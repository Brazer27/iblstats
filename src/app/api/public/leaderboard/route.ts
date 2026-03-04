import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

type PlayerStatInput = {
  player_id: number;
  team_id: number;
  mins?: number;
  pts?: number;
  fg?: number;
  fg_att?: number;
  tp?: number;
  tp_att?: number;
  twop?: number;
  twop_att?: number;
  ft?: number;
  ft_att?: number;
  oreb?: number;
  dreb?: number;
  reb?: number;
  ast?: number;
  turnovers?: number;
  stl?: number;
  blk?: number;
  pf?: number;
  plus_minus?: number;
};

type PlayerGameStatRow = PlayerStatInput & {
  id: number;
  game_id: number;
  created_at: string;
};

export async function POST(
  req: Request,
  { params }: { params: { gameId: string } },
) {
  try {
    // AUTH: simple API key check (server-side .env)
    const adminKey = req.headers.get("x-admin-key") || "";
    if (adminKey !== process.env.ADMIN_API_KEY) {
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    }

    const { gameId } = params;
    const gameIdNum = Number(gameId);
    if (!Number.isInteger(gameIdNum) || gameIdNum <= 0) {
      return NextResponse.json({ error: "invalid gameId" }, { status: 400 });
    }

    const body = await req.json();
    if (!Array.isArray(body) || body.length === 0) {
      return NextResponse.json(
        { error: "expected non-empty array" },
        { status: 400 },
      );
    }

    // normalize & validate each stat object
    const normalized: PlayerStatInput[] = body.map((s: any) => ({
      player_id: Number(s.player_id),
      team_id: Number(s.team_id),
      mins: s.mins === undefined ? 0 : Number(s.mins),
      pts: s.pts === undefined ? 0 : Number(s.pts),
      fg: s.fg === undefined ? 0 : Number(s.fg),
      fg_att: s.fg_att === undefined ? 0 : Number(s.fg_att),
      tp: s.tp === undefined ? 0 : Number(s.tp),
      tp_att: s.tp_att === undefined ? 0 : Number(s.tp_att),
      twop: s.twop === undefined ? 0 : Number(s.twop),
      twop_att: s.twop_att === undefined ? 0 : Number(s.twop_att),
      ft: s.ft === undefined ? 0 : Number(s.ft),
      ft_att: s.ft_att === undefined ? 0 : Number(s.ft_att),
      oreb: s.oreb === undefined ? 0 : Number(s.oreb),
      dreb: s.dreb === undefined ? 0 : Number(s.dreb),
      reb: s.reb === undefined ? 0 : Number(s.reb),
      ast: s.ast === undefined ? 0 : Number(s.ast),
      turnovers: s.turnovers === undefined ? 0 : Number(s.turnovers),
      stl: s.stl === undefined ? 0 : Number(s.stl),
      blk: s.blk === undefined ? 0 : Number(s.blk),
      pf: s.pf === undefined ? 0 : Number(s.pf),
      plus_minus: s.plus_minus === undefined ? 0 : Number(s.plus_minus),
    }));

    // build insert payload with game_id
    const insertPayload = normalized.map((r) => ({ ...r, game_id: gameIdNum }));

    // --- INSERT PLAYER STATS (no generics on .from to avoid TS issues) ---
    const insertResponse = await supabaseServer
      .from("player_game_stats")
      .insert(insertPayload)
      .select();

    if (insertResponse.error) {
      return NextResponse.json(
        { error: insertResponse.error },
        { status: 500 },
      );
    }

    // safe typed array of inserted rows (cast after call)
    const insertedRows = (insertResponse.data ?? []) as PlayerGameStatRow[];
    const insertedCount = insertedRows.length;

    // --- FETCH rows for aggregation (no generics) ---
    const rowsResponse = await supabaseServer
      .from("player_game_stats")
      .select("team_id, pts")
      .eq("game_id", gameIdNum);

    if (rowsResponse.error) {
      return NextResponse.json({ error: rowsResponse.error }, { status: 500 });
    }

    const rowsArr = (rowsResponse.data ?? []) as {
      team_id: number;
      pts: number;
    }[];

    // compute totals per team
    const teamTotals = rowsArr.reduce<Record<number, number>>((acc, row) => {
      const tid = Number(row.team_id);
      const pts = Number(row.pts ?? 0);
      acc[tid] = (acc[tid] || 0) + pts;
      return acc;
    }, {});

    // --- FETCH game info (no generics) ---
    const gameResponse = await supabaseServer
      .from("games")
      .select("id, home_team_id, away_team_id")
      .eq("id", gameIdNum)
      .single();

    if (gameResponse.error) {
      return NextResponse.json({ error: gameResponse.error }, { status: 500 });
    }

    const gameData = gameResponse.data;
    if (!gameData) {
      return NextResponse.json({ error: "game not found" }, { status: 404 });
    }

    const homeTeamId = Number(gameData.home_team_id);
    const awayTeamId = Number(gameData.away_team_id);

    const home_score = teamTotals[homeTeamId] ?? null;
    const away_score = teamTotals[awayTeamId] ?? null;

    // update games table if we have scores
    const updatePayload: Partial<{ home_score: number; away_score: number }> =
      {};
    if (home_score !== null) updatePayload.home_score = home_score;
    if (away_score !== null) updatePayload.away_score = away_score;

    if (Object.keys(updatePayload).length > 0) {
      const updateResponse = await supabaseServer
        .from("games")
        .update(updatePayload)
        .eq("id", gameIdNum);

      if (updateResponse.error) {
        return NextResponse.json(
          { error: updateResponse.error },
          { status: 500 },
        );
      }
    }

    return NextResponse.json({
      ok: true,
      inserted_count: insertedCount,
      home_score,
      away_score,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message ?? String(err) },
      { status: 500 },
    );
  }
}

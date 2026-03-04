import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

export async function GET(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const idNum = Number(params.id);
    if (!Number.isInteger(idNum) || idNum <= 0)
      return NextResponse.json({ error: "invalid id" }, { status: 400 });

    const tResp = await supabaseServer
      .from("teams")
      .select("*")
      .eq("id", idNum)
      .single();
    if (tResp.error)
      return NextResponse.json({ error: tResp.error }, { status: 500 });
    const team = tResp.data;
    if (!team)
      return NextResponse.json({ error: "team not found" }, { status: 404 });

    // roster
    const rosterResp = await supabaseServer
      .from("players")
      .select("*")
      .eq("team_id", idNum);
    if (rosterResp.error)
      return NextResponse.json({ error: rosterResp.error }, { status: 500 });
    const roster = rosterResp.data ?? [];

    // team aggregated totals (sum over player_game_stats where team_id = id)
    const rowsResp = await supabaseServer
      .from("player_game_stats")
      .select("pts, reb, ast")
      .eq("team_id", idNum);
    if (rowsResp.error)
      return NextResponse.json({ error: rowsResp.error }, { status: 500 });
    const rows = (rowsResp.data ?? []) as any[];

    const totals = rows.reduce(
      (acc, r) => {
        acc.games += 1; // note: this counts rows, not unique games; for accurate games count use distinct game_id
        acc.pts += Number(r.pts ?? 0);
        acc.reb += Number(r.reb ?? (r.oreb ?? 0) + (r.dreb ?? 0));
        acc.ast += Number(r.ast ?? 0);
        return acc;
      },
      { games: 0, pts: 0, reb: 0, ast: 0 },
    );

    return NextResponse.json({ ok: true, team, roster, totals });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message ?? String(err) },
      { status: 500 },
    );
  }
}

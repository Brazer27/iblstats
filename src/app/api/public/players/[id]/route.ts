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

    const pResp = await supabaseServer
      .from("players")
      .select("*")
      .eq("id", idNum)
      .single();
    if (pResp.error)
      return NextResponse.json({ error: pResp.error }, { status: 500 });
    const player = pResp.data;
    if (!player)
      return NextResponse.json({ error: "player not found" }, { status: 404 });

    // fetch all stats for player
    const statsResp = await supabaseServer
      .from("player_game_stats")
      .select("*")
      .eq("player_id", idNum);
    if (statsResp.error)
      return NextResponse.json({ error: statsResp.error }, { status: 500 });
    const stats = (statsResp.data ?? []) as any[];

    // aggregate
    const totals = stats.reduce(
      (acc, s) => {
        acc.games += 1;
        acc.pts += Number(s.pts ?? 0);
        acc.reb += Number(s.reb ?? (s.oreb ?? 0) + (s.dreb ?? 0));
        acc.ast += Number(s.ast ?? 0);
        acc.fg += Number(s.fg ?? 0);
        acc.fg_att += Number(s.fg_att ?? 0);
        return acc;
      },
      { games: 0, pts: 0, reb: 0, ast: 0, fg: 0, fg_att: 0 },
    );

    const ppg = totals.games ? +(totals.pts / totals.games).toFixed(2) : 0;
    const fg_pct = totals.fg_att
      ? +((totals.fg / totals.fg_att) * 100).toFixed(2)
      : 0;

    return NextResponse.json({
      ok: true,
      player,
      totals: { ...totals, ppg, fg_pct },
      raw_stats: stats,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message ?? String(err) },
      { status: 500 },
    );
  }
}

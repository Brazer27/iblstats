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

    const gameResp = await supabaseServer
      .from("games")
      .select("*")
      .eq("id", idNum)
      .single();
    if (gameResp.error)
      return NextResponse.json({ error: gameResp.error }, { status: 500 });
    const game = gameResp.data;
    if (!game)
      return NextResponse.json({ error: "game not found" }, { status: 404 });

    // boxscore: all player_game_stats for this game
    const boxResp = await supabaseServer
      .from("player_game_stats")
      .select("*")
      .eq("game_id", idNum);
    if (boxResp.error)
      return NextResponse.json({ error: boxResp.error }, { status: 500 });
    const box = boxResp.data ?? [];

    return NextResponse.json({ ok: true, game, boxscore: box });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message ?? String(err) },
      { status: 500 },
    );
  }
}

import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabaseServer";

export async function POST(req: Request) {
  const adminKey = req.headers.get("x-admin-key") || "";
  if (adminKey !== process.env.ADMIN_API_KEY) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  // expected: { date: string, home_team_id: number, away_team_id: number, season?: string }
  const { date, home_team_id, away_team_id, season } = body;

  if (!date || !home_team_id || !away_team_id) {
    return NextResponse.json({ error: "missing fields" }, { status: 400 });
  }

  const { data, error } = await supabaseServer
    .from("games")
    .insert([{ date, home_team_id, away_team_id, season }])
    .select("id")
    .single();

  if (error) return NextResponse.json({ error }, { status: 500 });

  return NextResponse.json({ ok: true, gameId: data.id });
}

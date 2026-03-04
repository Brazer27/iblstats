import { NextResponse } from "next/server";

export async function POST(
  req: Request,
  { params }: { params: { gameId: string } },
) {
  const adminKey = req.headers.get("x-admin-key") || "";
  if (adminKey !== process.env.ADMIN_API_KEY) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { gameId } = params;
  const body = await req.json(); // expect array of player stats

  // Placeholder: echo kembali
  return NextResponse.json({ ok: true, gameId, received: body });
}

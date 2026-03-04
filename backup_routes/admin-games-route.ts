import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const adminKey = req.headers.get("x-admin-key") || "";
  if (adminKey !== process.env.ADMIN_API_KEY) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  // sementara: echo balik payload
  return NextResponse.json({ ok: true, received: body });
}

import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { dbRun } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ ok: true, guest: true });
  }

  try {
    const body = await req.json();
    const clipId = String(body?.clipId || "").trim();
    const source = String(body?.source || "unknown").trim();
    if (!clipId) {
      return NextResponse.json({ error: "clipId required." }, { status: 400 });
    }

    await dbRun(
      `INSERT INTO honyme_hidden_clips (user_id, clip_id, source, created_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT (user_id, clip_id) DO NOTHING`,
      user.id,
      clipId,
      source,
      new Date().toISOString()
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to hide clip." },
      { status: 500 }
    );
  }
}

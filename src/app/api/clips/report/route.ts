import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { dbRun } from "@/lib/db";
import { generateId } from "@/lib/crypto";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    const body = await req.json();
    const clipId = String(body?.clipId || "").trim();
    const source = String(body?.source || "unknown").trim();
    const title = String(body?.title || "Clip").trim().slice(0, 140);
    const reason = String(body?.reason || "Inappropriate or irrelevant clip").trim().slice(0, 240);

    if (!clipId) {
      return NextResponse.json({ error: "clipId required." }, { status: 400 });
    }

    await dbRun(
      `INSERT INTO honyme_reported_clips (id, user_id, clip_id, source, title, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      generateId("rep"),
      user?.id || "guest",
      clipId,
      source,
      title,
      reason,
      new Date().toISOString()
    );

    if (user) {
      await dbRun(
        `INSERT INTO honyme_hidden_clips (user_id, clip_id, source, created_at)
         VALUES (?, ?, ?, ?) ON CONFLICT (user_id, clip_id) DO NOTHING`,
        user.id,
        clipId,
        source,
        new Date().toISOString()
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to report clip." },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { dbRun } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const body = await req.json();
  const sessionId = String(body?.sessionId || "").trim();
  const label = String(body?.accountLabel || sessionId).trim();
  if (!sessionId) {
    return NextResponse.json({ error: "sessionId required." }, { status: 400 });
  }
  await dbRun(
    `INSERT INTO honyme_worker_sessions (session_id, status, last_used, account_label)
     VALUES (?, 'free', ?, ?) ON CONFLICT (session_id) DO NOTHING`,
    sessionId,
    new Date().toISOString(),
    label
  );
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: NextRequest) {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const body = await req.json();
  const sessionId = String(body?.sessionId || "").trim();
  const status = ["free", "busy", "off"].includes(body?.status) ? body.status : "free";
  if (!sessionId) {
    return NextResponse.json({ error: "sessionId required." }, { status: 400 });
  }
  await dbRun(
    `UPDATE honyme_worker_sessions SET status = ? WHERE session_id = ?`,
    status,
    sessionId
  );
  return NextResponse.json({ ok: true });
}

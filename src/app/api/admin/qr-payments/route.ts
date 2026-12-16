import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { dbAll, dbGet, dbRun } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const rows = await dbAll(
    "SELECT * FROM honyme_qr_payments ORDER BY created_at DESC LIMIT 50"
  );
  return NextResponse.json({ qrPayments: rows });
}

export async function PATCH(req: NextRequest) {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const id = String(body?.id || "").trim();
  const action = body?.action === "reject" ? "rejected" : "approved";

  if (!id) {
    return NextResponse.json({ error: "Payment ID required." }, { status: 400 });
  }

  const row = await dbGet<{ id: string; user_id: string }>(
    "SELECT id, user_id FROM honyme_qr_payments WHERE id = ?",
    id
  );
  if (!row) {
    return NextResponse.json({ error: "QR payment record not found." }, { status: 404 });
  }

  const nowIso = new Date().toISOString();
  await dbRun(
    "UPDATE honyme_qr_payments SET status = ?, reviewed_at = ? WHERE id = ?",
    action,
    nowIso,
    id
  );

  if (action === "approved") {
    const endIso = new Date(Date.now() + 30 * 86400 * 1000).toISOString();
    await dbRun(
      `UPDATE honyme_users SET plan = 'pro', plan_status = 'active', plan_end_date = ? WHERE id = ?`,
      endIso,
      row.user_id
    );

    const worker = await dbGet<{ session_id: string }>(
      `SELECT session_id FROM honyme_worker_sessions WHERE status != 'off' ORDER BY last_used ASC LIMIT 1`
    );
    const assignedSession = worker?.session_id || "worker_01";
    await dbRun(
      `INSERT INTO honyme_user_sessions (user_id, session_id, plan_start, plan_end, active)
       VALUES (?, ?, ?, ?, TRUE)
       ON CONFLICT (user_id) DO UPDATE SET session_id = EXCLUDED.session_id, plan_start = EXCLUDED.plan_start, plan_end = EXCLUDED.plan_end, active = TRUE`,
      row.user_id,
      assignedSession,
      nowIso,
      endIso
    );
  }

  return NextResponse.json({ ok: true, id, status: action });
}

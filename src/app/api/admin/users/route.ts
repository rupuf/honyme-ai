import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { dbRun } from "@/lib/db";

export const runtime = "nodejs";

export async function PATCH(req: NextRequest) {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const body = await req.json();
  const userId = String(body?.userId || "");
  if (!userId) {
    return NextResponse.json({ error: "userId required." }, { status: 400 });
  }

  if (body?.plan === "pro" || body?.plan === "free") {
    await dbRun("UPDATE honyme_users SET plan = ? WHERE id = ?", body.plan, userId);
  }
  if (body?.resetDaily === true) {
    await dbRun("UPDATE honyme_users SET videos_today = 0 WHERE id = ?", userId);
  }
  return NextResponse.json({ ok: true });
}

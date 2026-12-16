import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { dbAll, dbRun } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const plans = await dbAll("SELECT * FROM honyme_plans ORDER BY price ASC");
  return NextResponse.json({ plans });
}

export async function POST(req: NextRequest) {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const body = await req.json();
  const rawName = String(body?.name || "").trim();
  const planId =
    String(body?.plan_id || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "") ||
    rawName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const price = Math.max(0, Number.parseInt(String(body?.price || 0), 10) || 0);
  const videosPerDay = Math.max(0, Number.parseInt(String(body?.videos_per_day || 10), 10) || 0);
  const maxSeconds = Math.min(60, Math.max(15, Number.parseInt(String(body?.max_seconds || 50), 10) || 50));

  if (!planId || !rawName) {
    return NextResponse.json({ error: "Plan name is required." }, { status: 400 });
  }

  await dbRun(
    `INSERT INTO honyme_plans (plan_id, name, price, videos_per_day, max_seconds)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (plan_id) DO UPDATE SET
       name = EXCLUDED.name,
       price = EXCLUDED.price,
       videos_per_day = EXCLUDED.videos_per_day,
       max_seconds = EXCLUDED.max_seconds`,
    planId,
    rawName,
    price,
    videosPerDay,
    maxSeconds
  );

  if (planId === "pro") {
    await dbRun(
      `INSERT INTO honyme_settings (key, value, updated_at) VALUES ('pro_price_inr', ?, ?)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at`,
      String(price),
      new Date().toISOString()
    );
  }

  return NextResponse.json({ ok: true, plan_id: planId });
}

export async function DELETE(req: NextRequest) {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const { searchParams } = new URL(req.url);
  const planId = (searchParams.get("planId") || "").trim();
  if (!planId || planId === "free" || planId === "pro") {
    return NextResponse.json({ error: "Cannot delete core free/pro plans." }, { status: 400 });
  }
  await dbRun("DELETE FROM honyme_plans WHERE plan_id = ?", planId);
  return NextResponse.json({ ok: true });
}

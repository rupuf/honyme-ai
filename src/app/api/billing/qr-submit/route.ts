import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { dbGet, dbRun } from "@/lib/db";
import { getAllSettings } from "@/lib/settings";
import { generateId } from "@/lib/crypto";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const planId = String(body?.planId || "pro").trim();
  const utrNote = String(body?.utrNote || "").trim().slice(0, 120);
  const screenshotData = String(body?.screenshotData || "").trim();

  if (!screenshotData || !screenshotData.startsWith("data:image/")) {
    return NextResponse.json(
      { error: "Please upload your payment screenshot (JPG/PNG)." },
      { status: 400 }
    );
  }

  if (screenshotData.length > 4 * 1024 * 1024) {
    return NextResponse.json(
      { error: "Screenshot is too large (max 3MB)." },
      { status: 400 }
    );
  }

  const settings = await getAllSettings();
  const dbPlan = await dbGet<{ plan_id: string; name: string; price: number }>(
    "SELECT plan_id, name, price FROM honyme_plans WHERE plan_id = ?",
    planId
  );

  const amountInr =
    dbPlan && dbPlan.price > 0
      ? Number(dbPlan.price)
      : Math.max(1, Number.parseInt(settings.pro_price_inr, 10) || 299);
  const planName = dbPlan ? dbPlan.name : `${settings.site_name} Pro`;

  const id = generateId("qrp");
  await dbRun(
    `INSERT INTO honyme_qr_payments (id, user_id, user_email, plan_id, plan_name, amount_inr, utr_note, screenshot_data, status, created_at, reviewed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, '')`,
    id,
    user.id,
    user.email,
    planId,
    planName,
    amountInr,
    utrNote,
    screenshotData,
    new Date().toISOString()
  );

  return NextResponse.json({
    ok: true,
    id,
    status: "pending",
    message:
      "Payment screenshot submitted! Your plan will be activated within 20 minutes after verification.",
  });
}

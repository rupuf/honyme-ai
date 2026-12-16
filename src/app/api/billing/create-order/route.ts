import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getAllSettings } from "@/lib/settings";
import { dbGet, dbRun } from "@/lib/db";
import { generateId } from "@/lib/crypto";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const requestedPlanId = String(body?.planId || "pro").trim();

  const settings = await getAllSettings();
  const dbPlan = await dbGet<{
    plan_id: string;
    name: string;
    price: number;
  }>("SELECT plan_id, name, price FROM honyme_plans WHERE plan_id = ?", requestedPlanId);

  const amountInr = Math.max(
    1,
    dbPlan && dbPlan.price > 0
      ? Number(dbPlan.price)
      : Number.parseInt(settings.pro_price_inr, 10) || 299
  );
  const amountPaise = amountInr * 100;
  const planName = dbPlan ? `${dbPlan.name} (₹${amountInr}/mo)` : `${settings.site_name} Pro (₹${amountInr}/mo)`;
  const keyId = settings.razorpay_key_id.trim();
  const keySecret = settings.razorpay_key_secret.trim();
  const nowIso = new Date().toISOString();

  if (keyId.startsWith("rzp_") && keySecret) {
    try {
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
      const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${authHeader}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: "INR",
          receipt: `hn_${Date.now()}`,
          notes: { userId: user.id, userEmail: user.email, plan: planName },
        }),
      });
      const rzpJson = (await rzpRes.json()) as {
        id?: string;
        error?: { description?: string };
      };
      if (!rzpRes.ok || !rzpJson.id) {
        return NextResponse.json(
          { error: rzpJson.error?.description || "Razorpay order creation failed." },
          { status: 502 }
        );
      }

      await dbRun(
        `INSERT INTO honyme_payments (id, user_id, user_email, amount_inr, status, mode, razorpay_order_id, razorpay_payment_id, plan_name, created_at)
         VALUES (?, ?, ?, ?, 'created', ?, ?, NULL, ?, ?)`,
        generateId("pay"),
        user.id,
        user.email,
        amountInr,
        settings.razorpay_mode,
        rzpJson.id,
        planName,
        nowIso
      );

      return NextResponse.json({
        mode: "razorpay",
        keyId,
        orderId: rzpJson.id,
        amount: amountPaise,
        amountInr,
        currency: "INR",
        planName,
        user: { name: user.name, email: user.email },
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed to connect to Razorpay." },
        { status: 502 }
      );
    }
  }

  const sandboxOrderId = `order_sandbox_${Date.now()}`;
  await dbRun(
    `INSERT INTO honyme_payments (id, user_id, user_email, amount_inr, status, mode, razorpay_order_id, razorpay_payment_id, plan_name, created_at)
     VALUES (?, ?, ?, ?, 'created', 'sandbox', ?, NULL, ?, ?)`,
    generateId("pay"),
    user.id,
    user.email,
    amountInr,
    sandboxOrderId,
    planName,
    nowIso
  );

  return NextResponse.json({
    mode: "sandbox",
    orderId: sandboxOrderId,
    amount: amountPaise,
    amountInr,
    currency: "INR",
    planName,
  });
}

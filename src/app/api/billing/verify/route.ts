import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getSessionUser } from "@/lib/auth";
import { getAllSettings } from "@/lib/settings";
import { dbRun } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }

  const body = await req.json();
  const orderId = String(body?.razorpay_order_id || "");
  const paymentId = String(body?.razorpay_payment_id || "");
  const signature = String(body?.razorpay_signature || "");
  const isSandbox = Boolean(body?.sandbox);

  if (!orderId) {
    return NextResponse.json({ error: "Missing order ID." }, { status: 400 });
  }

  if (!isSandbox) {
    const settings = await getAllSettings();
    const secret = settings.razorpay_key_secret.trim();
    if (!secret) {
      return NextResponse.json({ error: "Razorpay secret not configured." }, { status: 400 });
    }
    const expected = crypto
      .createHmac("sha256", secret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
    if (expected !== signature) {
      return NextResponse.json({ error: "Invalid payment signature." }, { status: 400 });
    }
  }

  await dbRun(
    `UPDATE honyme_payments SET status = 'paid', razorpay_payment_id = ? WHERE razorpay_order_id = ? AND user_id = ?`,
    paymentId || `pay_sandbox_${Date.now()}`,
    orderId,
    user.id
  );
  await dbRun(`UPDATE honyme_users SET plan = 'pro' WHERE id = ?`, user.id);

  return NextResponse.json({ ok: true, plan: "pro" });
}

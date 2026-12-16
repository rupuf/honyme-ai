import { NextRequest, NextResponse } from "next/server";
import { dbGet, dbRun } from "@/lib/db";
import { generateId, hashPassword } from "@/lib/crypto";
import { computeAccessState, DbUserRow, setSessionCookie, toUserPublic } from "@/lib/auth";
import { getPublicSettings } from "@/lib/settings";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");
    const agreedPrivacy = Boolean(body?.agreedPrivacy);

    if (!agreedPrivacy) {
      return NextResponse.json(
        { error: "Please agree to the Privacy Policy to create an account." },
        { status: 400 }
      );
    }

    if (!name || !email || password.length < 6) {
      return NextResponse.json(
        { error: "Name, valid email, aur kam se kam 6-character password zaroori hai." },
        { status: 400 }
      );
    }

    const existing = await dbGet<{ id: string }>("SELECT id FROM honyme_users WHERE email = ?", email);
    if (existing) {
      return NextResponse.json(
        { error: "Is email par account pehle se bana hai. Login karein." },
        { status: 409 }
      );
    }

    const id = generateId("usr");
    const nowIso = new Date().toISOString();
    await dbRun(
      `INSERT INTO honyme_users (id, name, email, password_hash, role, plan, videos_today, videos_today_date, total_videos, created_at)
       VALUES (?, ?, ?, ?, 'user', 'free', 0, '', 0, ?)`,
      id,
      name,
      email,
      hashPassword(password),
      nowIso
    );

    const row = await dbGet<DbUserRow>("SELECT * FROM honyme_users WHERE id = ?", id);
    if (!row) throw new Error("Failed to create account.");

    await setSessionCookie(id, "user");
    const user = toUserPublic(row);
    const publicSettings = await getPublicSettings();
    return NextResponse.json({
      user,
      access: computeAccessState(user, publicSettings),
      publicSettings,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Signup failed." },
      { status: 500 }
    );
  }
}

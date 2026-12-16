import { NextRequest, NextResponse } from "next/server";
import { dbGet } from "@/lib/db";
import { verifyPassword } from "@/lib/crypto";
import { computeAccessState, DbUserRow, setSessionCookie, toUserPublic } from "@/lib/auth";
import { getPublicSettings } from "@/lib/settings";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");

    const row = await dbGet<DbUserRow>("SELECT * FROM honyme_users WHERE email = ?", email);
    if (!row || !verifyPassword(password, row.password_hash)) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    await setSessionCookie(row.id, row.role);
    const user = toUserPublic(row);
    const publicSettings = await getPublicSettings();
    return NextResponse.json({
      user,
      access: computeAccessState(user, publicSettings),
      publicSettings,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed." },
      { status: 500 }
    );
  }
}

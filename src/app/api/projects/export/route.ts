import { NextResponse } from "next/server";
import {
  computeAccessState,
  getSessionUser,
  incrementUserVideoCount,
} from "@/lib/auth";
import { getPublicSettings } from "@/lib/settings";

export const runtime = "nodejs";

export async function POST() {
  const [user, pub] = await Promise.all([getSessionUser(), getPublicSettings()]);
  if (!user) {
    return NextResponse.json({ ok: true, watermark: true, maxQuality: "720p" });
  }

  const access = computeAccessState(user, pub);
  if (!access.canExport) {
    return NextResponse.json(
      { error: access.reason || "Daily export limit reached.", code: "LIMIT_REACHED" },
      { status: 429 }
    );
  }

  await incrementUserVideoCount(user.id);
  const refreshed = await getSessionUser();
  return NextResponse.json({
    ok: true,
    access: computeAccessState(refreshed, pub),
  });
}

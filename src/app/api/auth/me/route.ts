import { NextResponse } from "next/server";
import { computeAccessState, getSessionUser } from "@/lib/auth";
import { getPublicSettings } from "@/lib/settings";

export const runtime = "nodejs";

export async function GET() {
  try {
    const [user, publicSettings] = await Promise.all([
      getSessionUser(),
      getPublicSettings(),
    ]);
    return NextResponse.json({
      user,
      access: computeAccessState(user, publicSettings),
      publicSettings,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load session." },
      { status: 500 }
    );
  }
}

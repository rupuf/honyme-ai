import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getAllSettings, getPublicSettings, updateSettings } from "@/lib/settings";
import { AdminSettings } from "@/types/honyme";

export const runtime = "nodejs";

export async function GET() {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  return NextResponse.json({
    settings: await getAllSettings(),
    publicSettings: await getPublicSettings(),
  });
}

export async function PUT(req: NextRequest) {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const body = (await req.json()) as Partial<AdminSettings>;
  const settings = await updateSettings(body);
  return NextResponse.json({
    ok: true,
    settings,
    publicSettings: await getPublicSettings(),
  });
}

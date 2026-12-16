import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getAllSettings } from "@/lib/settings";
import { searchMultiSourceClips } from "@/lib/clipAdapters";
import { AspectFormat } from "@/types/honyme";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();
    const rawFormat = searchParams.get("format") || "9:16";
    const format = (["9:16", "1:1", "16:9"].includes(rawFormat) ? rawFormat : "9:16") as AspectFormat;

    if (!q) {
      return NextResponse.json({ clips: [] });
    }

    const [user, settings] = await Promise.all([getSessionUser(), getAllSettings()]);
    const clips = await searchMultiSourceClips({
      query: q,
      format,
      settings,
      userId: user?.id,
    });

    return NextResponse.json({ clips });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Clip search failed." },
      { status: 500 }
    );
  }
}

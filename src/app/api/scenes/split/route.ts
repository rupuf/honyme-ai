import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getAllSettings, getPublicSettings } from "@/lib/settings";
import { splitScriptWithAI } from "@/lib/sceneEngine";
import { searchMultiSourceClips } from "@/lib/clipAdapters";
import { AspectFormat, TemplateKind } from "@/types/honyme";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const script = String(body?.script || "").trim();
    const format = (["9:16", "1:1", "16:9"].includes(body?.format) ? body.format : "9:16") as AspectFormat;
    const template = (["Reel", "Shorts", "Ad", "Story", "Facts", "Motivation"].includes(body?.template)
      ? body.template
      : "Reel") as TemplateKind;

    if (!script) {
      return NextResponse.json({ error: "Script ya voice text daalein." }, { status: 400 });
    }

    const [user, settings, pub] = await Promise.all([
      getSessionUser(),
      getAllSettings(),
      getPublicSettings(),
    ]);

    const { scenes, usedAi } = await splitScriptWithAI({
      script,
      template,
      maxDurationSec: pub.maxDurationSec,
      settings,
    });

    // Fetch multi-source clip options for every scene in parallel
    const enriched = await Promise.all(
      scenes.map(async (scene) => {
        const primaryQ = scene.isHook
          ? `${scene.keywords[0] || "dramatic"} cinematic`
          : scene.keywords[0] || "abstract motion";
        let options = await searchMultiSourceClips({
          query: primaryQ,
          format,
          settings,
          userId: user?.id,
        });
        if (options.length < 2 && scene.keywords[1]) {
          const alt = await searchMultiSourceClips({
            query: scene.keywords[1],
            format,
            settings,
            userId: user?.id,
          });
          const seen = new Set(options.map((o) => o.videoUrl));
          for (const a of alt) {
            if (!seen.has(a.videoUrl)) options.push(a);
          }
          options = options.slice(0, 8);
        }
        return {
          ...scene,
          options: options.slice(0, 6),
          selectedClip: options[0] || null,
        };
      })
    );

    return NextResponse.json({ scenes: enriched, usedAi });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to split script into scenes." },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getAllSettings } from "@/lib/settings";
import { writeScriptFromTopic } from "@/lib/sceneEngine";
import { TemplateKind } from "@/types/honyme";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const topic = String(body?.topic || "").trim();
    const template = (["Reel", "Shorts", "Ad", "Story", "Facts", "Motivation"].includes(body?.template)
      ? body.template
      : "Reel") as TemplateKind;
    const language = body?.language === "English" ? "English" : "Hinglish";

    if (!topic) {
      return NextResponse.json({ error: "Topic likhein (e.g. Subah jaldi uthne ke fayde)." }, { status: 400 });
    }

    const settings = await getAllSettings();
    const result = await writeScriptFromTopic({ topic, template, language, settings });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to write script." },
      { status: 500 }
    );
  }
}

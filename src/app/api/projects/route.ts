import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { dbAll, dbRun } from "@/lib/db";
import { generateId } from "@/lib/crypto";
import { HonymeProject, SceneItem } from "@/types/honyme";

export const runtime = "nodejs";

interface DbProjectRow {
  id: string;
  user_id: string;
  title: string;
  script: string;
  format: string;
  template: string;
  caption_style: string;
  caption_script_mode: string;
  export_quality: string;
  bg_music_id: string;
  total_duration_sec: number;
  scenes_json: string;
  created_at: string;
  updated_at: string;
}

function rowToProject(r: DbProjectRow): HonymeProject {
  let scenes: SceneItem[] = [];
  try {
    scenes = JSON.parse(r.scenes_json) as SceneItem[];
  } catch {
    scenes = [];
  }
  return {
    id: r.id,
    userId: r.user_id,
    title: r.title,
    script: r.script,
    format: r.format as HonymeProject["format"],
    template: r.template as HonymeProject["template"],
    captionStyle: r.caption_style as HonymeProject["captionStyle"],
    captionScriptMode: r.caption_script_mode as HonymeProject["captionScriptMode"],
    exportQuality: r.export_quality as HonymeProject["exportQuality"],
    bgMusicId: r.bg_music_id,
    totalDurationSec: Number(r.total_duration_sec || 0),
    scenes,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ projects: [] });
  }
  const rows = await dbAll<DbProjectRow>(
    "SELECT * FROM honyme_projects WHERE user_id = ? ORDER BY updated_at DESC LIMIT 40",
    user.id
  );
  return NextResponse.json({ projects: rows.map(rowToProject) });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Login required to save project." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const id = String(body?.id || "").trim() || generateId("prj");
    const title = String(body?.title || "Untitled Honyme Video").trim().slice(0, 120);
    const script = String(body?.script || "");
    const format = String(body?.format || "9:16");
    const template = String(body?.template || "Reel");
    const captionStyle = String(body?.captionStyle || "bold-pop");
    const captionScriptMode = String(body?.captionScriptMode || "roman");
    const exportQuality = String(body?.exportQuality || "720p");
    const bgMusicId = String(body?.bgMusicId || "none");
    const scenes = Array.isArray(body?.scenes) ? (body.scenes as SceneItem[]) : [];
    const totalDurationSec = scenes.reduce((acc, s) => acc + Number(s.durationSec || 4), 0);
    const nowIso = new Date().toISOString();

    await dbRun(
      `INSERT INTO honyme_projects (
         id, user_id, title, script, format, template, caption_style,
         caption_script_mode, export_quality, bg_music_id, total_duration_sec,
         scenes_json, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         script = EXCLUDED.script,
         format = EXCLUDED.format,
         template = EXCLUDED.template,
         caption_style = EXCLUDED.caption_style,
         caption_script_mode = EXCLUDED.caption_script_mode,
         export_quality = EXCLUDED.export_quality,
         bg_music_id = EXCLUDED.bg_music_id,
         total_duration_sec = EXCLUDED.total_duration_sec,
         scenes_json = EXCLUDED.scenes_json,
         updated_at = EXCLUDED.updated_at`,
      id,
      user.id,
      title,
      script,
      format,
      template,
      captionStyle,
      captionScriptMode,
      exportQuality,
      bgMusicId,
      totalDurationSec,
      JSON.stringify(scenes),
      nowIso,
      nowIso
    );

    return NextResponse.json({ ok: true, id, updatedAt: nowIso });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save project." },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { dbGet, dbRun } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }
  const { id } = await context.params;
  const row = await dbGet<Record<string, unknown>>(
    "SELECT * FROM honyme_projects WHERE id = ? AND user_id = ?",
    id,
    user.id
  );
  if (!row) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }
  return NextResponse.json({
    project: {
      id: row.id,
      userId: row.user_id,
      title: row.title,
      script: row.script,
      format: row.format,
      template: row.template,
      captionStyle: row.caption_style,
      captionScriptMode: row.caption_script_mode,
      exportQuality: row.export_quality,
      bgMusicId: row.bg_music_id,
      totalDurationSec: Number(row.total_duration_sec || 0),
      scenes: JSON.parse(String(row.scenes_json || "[]")),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    },
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }
  const { id } = await context.params;
  await dbRun("DELETE FROM honyme_projects WHERE id = ? AND user_id = ?", id, user.id);
  return NextResponse.json({ ok: true });
}

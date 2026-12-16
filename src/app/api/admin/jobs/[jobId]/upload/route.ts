import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { dbGet, dbRun } from "@/lib/db";
import { generateId } from "@/lib/crypto";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 500 * 1024 * 1024; // 500 MB

function isMp4Buffer(buf: Buffer): boolean {
  // Check ISO Base Media File Format 'ftyp' box at offset 4
  if (buf.length < 12) return false;
  return buf.subarray(4, 8).toString("ascii") === "ftyp";
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Only admin can upload to a job." }, { status: 403 });
  }

  const { jobId } = await context.params;
  const job = await dbGet<{
    job_id: string;
    user_id: string;
    session_id: string;
    status: string;
  }>("SELECT job_id, user_id, session_id, status FROM honyme_jobs WHERE job_id = ?", jobId);

  if (!job) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  const formData = await req.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Invalid multipart form data." }, { status: 400 });
  }

  const chunk = formData.get("file");
  const fileName = String(formData.get("fileName") || (chunk instanceof File ? chunk.name : "")).trim();
  const mimeType = String(formData.get("mimeType") || (chunk instanceof File ? chunk.type : "")).trim();
  const totalSize = Number(formData.get("totalSize") || (chunk instanceof File ? chunk.size : 0));
  const chunkIndex = Math.max(0, Number.parseInt(String(formData.get("chunkIndex") || "0"), 10) || 0);
  const totalChunks = Math.max(1, Number.parseInt(String(formData.get("totalChunks") || "1"), 10) || 1);

  if (!(chunk instanceof File)) {
    return NextResponse.json({ error: "Please select an MP4 video file." }, { status: 400 });
  }

  if (!fileName.toLowerCase().endsWith(".mp4") && mimeType !== "video/mp4") {
    return NextResponse.json(
      { error: "Only MP4 video files (.mp4) are allowed." },
      { status: 400 }
    );
  }

  if (totalSize > MAX_BYTES) {
    return NextResponse.json(
      { error: "File exceeds maximum allowed size of 500MB." },
      { status: 400 }
    );
  }

  const buf = Buffer.from(await chunk.arrayBuffer());
  if (chunkIndex === 0) {
    if (!isMp4Buffer(buf)) {
      return NextResponse.json(
        { error: "Invalid MP4 file. Please upload a valid .mp4 video." },
        { status: 400 }
      );
    }
    await dbRun("DELETE FROM honyme_render_chunks WHERE job_id = ?", jobId);
  }

  await dbRun(
    `INSERT INTO honyme_render_chunks (job_id, chunk_index, data)
     VALUES (?, ?, ?)
     ON CONFLICT (job_id, chunk_index) DO UPDATE SET data = EXCLUDED.data`,
    jobId,
    chunkIndex,
    buf
  );

  const isFinal = chunkIndex >= totalChunks - 1;
  if (!isFinal) {
    return NextResponse.json({ ok: true, partial: true, chunkIndex });
  }

  const nowIso = new Date().toISOString();
  const videoUrl = `/api/video/${jobId}/file`;
  const sizeMb = Number((totalSize / (1024 * 1024)).toFixed(2));
  const wasReady = job.status === "ready";

  await dbRun(
    `INSERT INTO honyme_renders (id, job_id, video_url, duration_sec, size_mb, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (job_id) DO UPDATE SET
       video_url = EXCLUDED.video_url,
       size_mb = EXCLUDED.size_mb,
       created_at = EXCLUDED.created_at`,
    generateId("rnd"),
    jobId,
    videoUrl,
    0,
    sizeMb,
    nowIso
  );

  await dbRun(
    `UPDATE honyme_jobs SET status = 'ready', error_message = '', updated_at = ? WHERE job_id = ?`,
    nowIso,
    jobId
  );

  if (job.session_id) {
    await dbRun(
      `UPDATE honyme_worker_sessions SET status = 'free', last_used = ? WHERE session_id = ? AND status != 'off'`,
      nowIso,
      job.session_id
    );
  }

  if (!wasReady) {
    await dbRun(
      `UPDATE honyme_users SET total_videos = total_videos + 1 WHERE id = ?`,
      job.user_id
    );
  }

  return NextResponse.json({
    ok: true,
    jobId,
    status: "ready",
    videoUrl,
    sizeMb,
  });
}

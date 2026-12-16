import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { dbGet } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const { jobId } = await context.params;
  const job = await dbGet<{
    job_id: string;
    user_id: string;
    prompt: string;
    format: string;
    status: string;
    scenes_json: string;
    error_message: string;
    created_at: string;
    updated_at: string;
  }>(
    `SELECT job_id, user_id, prompt, format, status, scenes_json, error_message, created_at, updated_at
     FROM honyme_jobs WHERE job_id = ?`,
    jobId
  );

  if (!job || (job.user_id !== user.id && user.role !== "admin")) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  const render = await dbGet<{
    video_url: string;
    duration_sec: number;
    size_mb: number;
  }>(`SELECT video_url, duration_sec, size_mb FROM honyme_renders WHERE job_id = ?`, jobId);

  // Strict white-label: never expose internal worker session_id or video_source to regular users
  return NextResponse.json({
    jobId: job.job_id,
    status: job.status,
    format: job.format,
    scenes: JSON.parse(job.scenes_json || "[]"),
    render: render
      ? {
          videoUrl: render.video_url,
          durationSec: render.duration_sec,
          sizeMb: render.size_mb,
        }
      : null,
    error: job.error_message || undefined,
    createdAt: job.created_at,
    updatedAt: job.updated_at,
  });
}

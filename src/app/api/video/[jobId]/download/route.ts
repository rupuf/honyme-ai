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
    status: string;
    scenes_json: string;
  }>(
    `SELECT job_id, user_id, status, scenes_json FROM honyme_jobs WHERE job_id = ?`,
    jobId
  );

  if (!job || (job.user_id !== user.id && user.role !== "admin")) {
    return NextResponse.json({ error: "Video not found." }, { status: 404 });
  }

  if (job.status !== "ready") {
    return NextResponse.json(
      { error: "Video is still rendering. Please check again shortly.", status: job.status },
      { status: 202 }
    );
  }

  const render = await dbGet<{
    video_url: string;
    duration_sec: number;
    size_mb: number;
  }>(`SELECT video_url, duration_sec, size_mb FROM honyme_renders WHERE job_id = ?`, jobId);

  return NextResponse.json({
    jobId: job.job_id,
    status: "ready",
    durationSec: render?.duration_sec || 0,
    sizeMb: render?.size_mb || 0,
    scenes: JSON.parse(job.scenes_json || "[]"),
  });
}

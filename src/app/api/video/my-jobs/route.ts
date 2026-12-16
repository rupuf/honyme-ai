import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { dbAll } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  if (user.role !== "admin" && user.plan !== "pro") {
    return NextResponse.json({ jobs: [] });
  }

  const rows = await dbAll<{
    job_id: string;
    prompt: string;
    format: string;
    status: string;
    video_url: string | null;
    duration_sec: number | null;
    size_mb: number | null;
    created_at: string;
  }>(
    `SELECT j.job_id, j.prompt, j.format, j.status, r.video_url, r.duration_sec, r.size_mb, j.created_at
     FROM honyme_jobs j
     LEFT JOIN honyme_renders r ON r.job_id = j.job_id
     WHERE j.user_id = ?
     ORDER BY j.created_at DESC
     LIMIT 20`,
    user.id
  );

  // Strictly white-labeled response for user
  return NextResponse.json({
    jobs: rows.map((r) => ({
      jobId: r.job_id,
      prompt: r.prompt,
      format: r.format,
      status: r.status,
      videoUrl: r.video_url,
      durationSec: r.duration_sec || 0,
      sizeMb: r.size_mb || 0,
      createdAt: r.created_at,
    })),
  });
}

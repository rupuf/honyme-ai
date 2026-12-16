import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { dbAll, dbGet, dbRun } from "@/lib/db";
import { generateId } from "@/lib/crypto";

export const runtime = "nodejs";

async function isAuthorizedWorker(req: NextRequest): Promise<boolean> {
  const workerKey = (req.headers.get("x-worker-key") || "").trim();
  const envKey = (process.env.WORKER_API_KEY || process.env.AUTH_SECRET || "").trim();
  if (workerKey && envKey && workerKey === envKey) return true;

  const user = await getSessionUser();
  return Boolean(user && user.role === "admin");
}

// GET /api/worker/jobs — fetch queued jobs for external worker
export async function GET(req: NextRequest) {
  if (!(await isAuthorizedWorker(req))) {
    return NextResponse.json({ error: "Admin or worker key required." }, { status: 403 });
  }

  const jobs = await dbAll<{
    job_id: string;
    user_id: string;
    session_id: string;
    prompt: string;
    format: string;
    status: string;
    created_at: string;
  }>(
    `SELECT job_id, user_id, session_id, prompt, format, status, created_at
     FROM honyme_jobs
     WHERE status IN ('queued', 'writing_html', 'rendering')
     ORDER BY created_at ASC
     LIMIT 20`
  );

  return NextResponse.json({ jobs });
}

// POST /api/worker/jobs — external worker updates status or submits finished MP4 URL
export async function POST(req: NextRequest) {
  if (!(await isAuthorizedWorker(req))) {
    return NextResponse.json({ error: "Admin or worker key required." }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const jobId = String(body?.jobId || "").trim();
  const status = String(body?.status || "ready").trim();
  const videoUrl = String(body?.videoUrl || "").trim();
  const durationSec = Number(body?.durationSec || 0);
  const sizeMb = Number(body?.sizeMb || 0);
  const errorMessage = String(body?.error || "").trim();

  if (!jobId) {
    return NextResponse.json({ error: "jobId is required." }, { status: 400 });
  }

  const job = await dbGet<{ job_id: string; session_id: string }>(
    "SELECT job_id, session_id FROM honyme_jobs WHERE job_id = ?",
    jobId
  );
  if (!job) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  const nowIso = new Date().toISOString();
  await dbRun(
    `UPDATE honyme_jobs
     SET status = ?, video_source = 'muse_ai', error_message = ?, updated_at = ?
     WHERE job_id = ?`,
    status,
    errorMessage,
    nowIso,
    jobId
  );

  if (status === "ready" && videoUrl) {
    await dbRun(
      `INSERT INTO honyme_renders (id, job_id, video_url, duration_sec, size_mb, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (job_id) DO UPDATE SET
         video_url = EXCLUDED.video_url,
         duration_sec = EXCLUDED.duration_sec,
         size_mb = EXCLUDED.size_mb`,
      generateId("rnd"),
      jobId,
      videoUrl,
      durationSec,
      sizeMb,
      nowIso
    );
  }

  if (status === "ready" || status === "failed") {
    await dbRun(
      `UPDATE honyme_worker_sessions SET status = 'free', last_used = ? WHERE session_id = ? AND status != 'off'`,
      nowIso,
      job.session_id
    );
  }

  return NextResponse.json({ ok: true, jobId, status });
}

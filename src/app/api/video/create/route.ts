import { NextRequest, NextResponse } from "next/server";
import { getSessionUser, incrementUserVideoCount } from "@/lib/auth";
import { dbGet, dbRun } from "@/lib/db";
import { getAllSettings } from "@/lib/settings";
import { generateId } from "@/lib/crypto";
import { ensureUserWorkerSession, processVideoJob } from "@/lib/videoWorker";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in to generate videos." }, { status: 401 });
  }

  // Paid plan gate: only Pro or Admin users can submit prompts
  if (user.role !== "admin" && user.plan !== "pro") {
    return NextResponse.json(
      {
        error: "An active Pro plan is required to generate prompt videos.",
        code: "PRO_REQUIRED",
      },
      { status: 402 }
    );
  }

  const settings = await getAllSettings();
  const proDailyLimit = Math.max(1, Number.parseInt(settings.pro_daily_limit, 10) || 20);
  if (user.role !== "admin" && user.videosToday >= proDailyLimit) {
    return NextResponse.json(
      { error: `Daily limit (${proDailyLimit} videos/day) reached. Please try again tomorrow.` },
      { status: 429 }
    );
  }

  // Queue length protection
  const maxQueue = Math.max(1, Number.parseInt(settings.max_queue_length, 10) || 20);
  const queueRow = await dbGet<{ cnt: string | number }>(
    `SELECT COUNT(*) as cnt FROM honyme_jobs WHERE status IN ('queued', 'writing_html', 'rendering')`
  );
  if (Number(queueRow?.cnt || 0) >= maxQueue) {
    return NextResponse.json(
      { error: "Render queue is currently busy. Please try again in a couple of minutes." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => ({}));
  const prompt = String(body?.prompt || "").trim();
  const format = ["9:16", "1:1", "16:9"].includes(body?.format) ? body.format : "9:16";

  if (!prompt || prompt.length < 6) {
    return NextResponse.json(
      { error: "Please enter a clear video prompt or script." },
      { status: 400 }
    );
  }

  const sessionId = await ensureUserWorkerSession(user.id);
  const jobId = generateId("job");
  const nowIso = new Date().toISOString();

  await dbRun(
    `INSERT INTO honyme_jobs (job_id, user_id, session_id, locked_by_session_id, prompt, format, status, video_source, scenes_json, error_message, created_at, updated_at)
     VALUES (?, ?, ?, '', ?, ?, 'queued', 'hyperframes', '[]', '', ?, ?)`,
    jobId,
    user.id,
    sessionId,
    prompt,
    format,
    nowIso,
    nowIso
  );

  await processVideoJob(jobId);

  const doneJob = await dbGet<{
    job_id: string;
    status: string;
    scenes_json: string;
    error_message: string;
  }>(`SELECT job_id, status, scenes_json, error_message FROM honyme_jobs WHERE job_id = ?`, jobId);

  await incrementUserVideoCount(user.id, doneJob?.status === "ready");

  if (doneJob?.status === "failed") {
    return NextResponse.json(
      {
        jobId,
        status: "failed",
        error: doneJob.error_message || "Video generation failed.",
      },
      { status: 422 }
    );
  }

  return NextResponse.json({
    jobId,
    status: doneJob?.status || "ready",
    scenes: JSON.parse(doneJob?.scenes_json || "[]"),
    error: doneJob?.error_message || undefined,
  });
}

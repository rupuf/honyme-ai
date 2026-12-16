import { dbGet, dbRun } from "./db";
import { getAllSettings, getPublicSettings } from "./settings";
import { splitScriptWithAI, writeScriptFromTopic } from "./sceneEngine";
import { searchMultiSourceClips } from "./clipAdapters";
import { AspectFormat, JobStatus } from "@/types/honyme";
import { generateId } from "./crypto";

// 5-minute cached check for primary AI video generator availability
let cachedPrimaryCheck: { available: boolean; checkedAt: number } | null = null;

async function isPrimaryGeneratorAvailable(): Promise<boolean> {
  const now = Date.now();
  if (cachedPrimaryCheck && now - cachedPrimaryCheck.checkedAt < 5 * 60 * 1000) {
    return cachedPrimaryCheck.available;
  }
  const settings = await getAllSettings();
  if (settings.video_source_mode === "hyperframes_only") {
    cachedPrimaryCheck = { available: false, checkedAt: now };
    return false;
  }
  // Primary direct-video endpoint (if configured via env) — falls back cleanly to HTML+Media pipeline
  const endpoint = (process.env.PRIMARY_VIDEO_ENGINE_URL || "").trim();
  let available = false;
  if (endpoint) {
    try {
      const res = await fetch(endpoint, { method: "HEAD", signal: AbortSignal.timeout(4000) });
      available = res.ok;
    } catch {
      available = false;
    }
  }
  cachedPrimaryCheck = { available, checkedAt: now };
  return available;
}

export async function ensureUserWorkerSession(userId: string): Promise<string> {
  const existing = await dbGet<{ session_id: string; active: boolean; plan_end: string }>(
    `SELECT session_id, active, plan_end FROM honyme_user_sessions WHERE user_id = ?`,
    userId
  );
  if (existing && existing.active && (!existing.plan_end || new Date(existing.plan_end).getTime() > Date.now())) {
    return existing.session_id;
  }

  const worker = await dbGet<{ session_id: string }>(
    `SELECT session_id FROM honyme_worker_sessions WHERE status != 'off' ORDER BY last_used ASC LIMIT 1`
  );
  const sessionId = worker?.session_id || "worker_01";
  const nowIso = new Date().toISOString();
  const endIso = new Date(Date.now() + 30 * 86400 * 1000).toISOString();

  await dbRun(
    `INSERT INTO honyme_user_sessions (user_id, session_id, plan_start, plan_end, active)
     VALUES (?, ?, ?, ?, TRUE)
     ON CONFLICT (user_id) DO UPDATE SET session_id = EXCLUDED.session_id, plan_start = EXCLUDED.plan_start, plan_end = EXCLUDED.plan_end, active = TRUE`,
    userId,
    sessionId,
    nowIso,
    endIso
  );
  return sessionId;
}

export async function processVideoJob(jobId: string): Promise<void> {
  const job = await dbGet<{
    job_id: string;
    user_id: string;
    session_id: string;
    prompt: string;
    format: string;
    status: JobStatus;
  }>(`SELECT * FROM honyme_jobs WHERE job_id = ?`, jobId);

  if (!job) return;

  const nowIso = () => new Date().toISOString();
  const settings = await getAllSettings();
  const pub = await getPublicSettings();
  const format = (["9:16", "1:1", "16:9"].includes(job.format) ? job.format : "9:16") as AspectFormat;

  try {
    // Lock job to assigned worker session
    await dbRun(
      `UPDATE honyme_jobs SET locked_by_session_id = ?, status = 'writing_html', updated_at = ? WHERE job_id = ?`,
      job.session_id,
      nowIso(),
      jobId
    );
    await dbRun(
      `UPDATE honyme_worker_sessions SET status = 'busy', last_used = ? WHERE session_id = ?`,
      nowIso(),
      job.session_id
    );

    // Stage 1: Check primary AI video generator if mode allows
    let videoSource: "muse_ai" | "hyperframes" = "hyperframes";
    if (settings.video_source_mode !== "hyperframes_only") {
      const primaryOk = await isPrimaryGeneratorAvailable();
      if (primaryOk) {
        videoSource = "muse_ai";
      } else if (settings.video_source_mode === "muse_only") {
        // Leave job queued for the external admin/worker to pick up via /api/worker/jobs
        await dbRun(
          `UPDATE honyme_jobs SET status = 'queued', video_source = 'muse_ai', updated_at = ? WHERE job_id = ?`,
          nowIso(),
          jobId
        );
        return;
      }
    }

    // Stage 2: Convert prompt into script (if short prompt) & split into timed HTML/motion scenes + ON media APIs
    let narrative = job.prompt.trim();
    if (narrative.split(/\s+/).length < 18) {
      const written = await writeScriptFromTopic({
        topic: narrative,
        template: "Reel",
        language: "English",
        settings,
      });
      narrative = written.script;
    }

    const { scenes } = await splitScriptWithAI({
      script: narrative,
      template: "Reel",
      maxDurationSec: pub.maxDurationSec,
      settings,
    });

    await dbRun(
      `UPDATE honyme_jobs SET status = 'rendering', video_source = ?, updated_at = ? WHERE job_id = ?`,
      videoSource,
      nowIso(),
      jobId
    );

    const enriched = await Promise.all(
      scenes.map(async (scene) => {
        const primaryQ = scene.isHook
          ? `${scene.keywords[0] || "dramatic"} cinematic`
          : scene.keywords[0] || "abstract motion";
        const options = await searchMultiSourceClips({
          query: primaryQ,
          format,
          settings,
          userId: job.user_id,
        });
        if (options.length < 2 && scene.keywords[1]) {
          const alt = await searchMultiSourceClips({
            query: scene.keywords[1],
            format,
            settings,
            userId: job.user_id,
          });
          const seen = new Set(options.map((o) => o.videoUrl));
          for (const a of alt) {
            if (!seen.has(a.videoUrl)) options.push(a);
          }
        }
        return {
          ...scene,
          options: options.slice(0, 6),
          selectedClip: options[0] || null,
        };
      })
    );

    const totalSec = enriched.reduce((acc, s) => acc + Number(s.durationSec || 4), 0);

    await dbRun(
      `UPDATE honyme_jobs SET status = 'ready', scenes_json = ?, updated_at = ? WHERE job_id = ?`,
      JSON.stringify(enriched),
      nowIso(),
      jobId
    );

    await dbRun(
      `INSERT INTO honyme_renders (id, job_id, video_url, duration_sec, size_mb, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (job_id) DO UPDATE SET video_url = EXCLUDED.video_url, duration_sec = EXCLUDED.duration_sec`,
      generateId("rnd"),
      jobId,
      `/api/video/${jobId}/download`,
      totalSec,
      Number((totalSec * 0.45).toFixed(2)),
      nowIso()
    );
  } catch (err) {
    await dbRun(
      `UPDATE honyme_jobs SET status = 'failed', error_message = ?, updated_at = ? WHERE job_id = ?`,
      err instanceof Error ? err.message : "Generation failed.",
      nowIso(),
      jobId
    );
  } finally {
    await dbRun(
      `UPDATE honyme_worker_sessions SET status = 'free', last_used = ? WHERE session_id = ? AND status != 'off'`,
      nowIso(),
      job.session_id
    );
  }
}

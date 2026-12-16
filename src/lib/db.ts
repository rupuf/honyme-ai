import { Pool, QueryResultRow } from "pg";
import { generateId, hashPassword } from "./crypto";

declare global {
  var __honymePgPool: Pool | undefined;
  var __honymeInitPromise: Promise<void> | undefined;
}

function getPool(): Pool {
  if (!globalThis.__honymePgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not configured.");
    }
    globalThis.__honymePgPool = new Pool({
      connectionString,
      ssl: connectionString.includes("localhost") ? false : { rejectUnauthorized: false },
      max: 8,
    });
  }
  return globalThis.__honymePgPool;
}

function toPgPlaceholders(sql: string): string {
  let idx = 0;
  return sql.replace(/\?/g, () => `$${++idx}`);
}

async function rawExec(sql: string): Promise<void> {
  await getPool().query(sql);
}

async function rawRun(sql: string, params: unknown[] = []): Promise<void> {
  await getPool().query(toPgPlaceholders(sql), params);
}

async function rawGet<T extends QueryResultRow>(
  sql: string,
  params: unknown[] = []
): Promise<T | undefined> {
  const res = await getPool().query<T>(toPgPlaceholders(sql), params);
  return res.rows[0];
}

async function rawAll<T extends QueryResultRow>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  const res = await getPool().query<T>(toPgPlaceholders(sql), params);
  return res.rows;
}

async function runSchemaAndSeeds(): Promise<void> {
  await rawExec(`
    CREATE TABLE IF NOT EXISTS honyme_users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      plan TEXT NOT NULL DEFAULT 'free',
      plan_status TEXT NOT NULL DEFAULT 'free',
      plan_end_date TEXT NOT NULL DEFAULT '',
      videos_today INTEGER NOT NULL DEFAULT 0,
      videos_today_date TEXT NOT NULL DEFAULT '',
      total_videos INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    ALTER TABLE honyme_users ADD COLUMN IF NOT EXISTS plan_status TEXT NOT NULL DEFAULT 'free';
    ALTER TABLE honyme_users ADD COLUMN IF NOT EXISTS plan_end_date TEXT NOT NULL DEFAULT '';

    CREATE TABLE IF NOT EXISTS honyme_plans (
      plan_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      price INTEGER NOT NULL,
      videos_per_day INTEGER NOT NULL,
      max_seconds INTEGER NOT NULL DEFAULT 50
    );

    CREATE TABLE IF NOT EXISTS honyme_worker_sessions (
      session_id TEXT PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'free',
      last_used TEXT NOT NULL DEFAULT '',
      account_label TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS honyme_user_sessions (
      user_id TEXT PRIMARY KEY,
      session_id TEXT NOT NULL,
      plan_start TEXT NOT NULL,
      plan_end TEXT NOT NULL,
      active BOOLEAN NOT NULL DEFAULT TRUE
    );

    CREATE TABLE IF NOT EXISTS honyme_jobs (
      job_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      session_id TEXT NOT NULL DEFAULT '',
      locked_by_session_id TEXT NOT NULL DEFAULT '',
      prompt TEXT NOT NULL,
      format TEXT NOT NULL DEFAULT '9:16',
      status TEXT NOT NULL DEFAULT 'queued',
      video_source TEXT NOT NULL DEFAULT 'hyperframes',
      scenes_json TEXT NOT NULL DEFAULT '[]',
      error_message TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS honyme_renders (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL UNIQUE,
      video_url TEXT NOT NULL,
      duration_sec DOUBLE PRECISION NOT NULL DEFAULT 0,
      size_mb DOUBLE PRECISION NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS honyme_render_chunks (
      job_id TEXT NOT NULL,
      chunk_index INTEGER NOT NULL,
      data BYTEA NOT NULL,
      PRIMARY KEY (job_id, chunk_index)
    );

    CREATE TABLE IF NOT EXISTS honyme_qr_payments (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_email TEXT NOT NULL,
      plan_id TEXT NOT NULL,
      plan_name TEXT NOT NULL,
      amount_inr INTEGER NOT NULL,
      utr_note TEXT NOT NULL DEFAULT '',
      screenshot_data TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      reviewed_at TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS honyme_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS honyme_projects (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      script TEXT NOT NULL,
      format TEXT NOT NULL DEFAULT '9:16',
      template TEXT NOT NULL DEFAULT 'Reel',
      caption_style TEXT NOT NULL DEFAULT 'bold-pop',
      caption_script_mode TEXT NOT NULL DEFAULT 'roman',
      export_quality TEXT NOT NULL DEFAULT '720p',
      bg_music_id TEXT NOT NULL DEFAULT 'none',
      total_duration_sec DOUBLE PRECISION NOT NULL DEFAULT 0,
      scenes_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS honyme_clip_cache (
      query_key TEXT PRIMARY KEY,
      results_json TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS honyme_hidden_clips (
      user_id TEXT NOT NULL,
      clip_id TEXT NOT NULL,
      source TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, clip_id)
    );

    CREATE TABLE IF NOT EXISTS honyme_reported_clips (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      clip_id TEXT NOT NULL,
      source TEXT NOT NULL,
      title TEXT NOT NULL,
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS honyme_payments (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_email TEXT NOT NULL,
      amount_inr INTEGER NOT NULL,
      status TEXT NOT NULL,
      mode TEXT NOT NULL,
      razorpay_order_id TEXT NOT NULL,
      razorpay_payment_id TEXT,
      plan_name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  const nowIso = new Date().toISOString();
  const defaults: Record<string, string> = {
    site_name: "Honyme AI",
    daily_free_limit: "3",
    pro_daily_limit: "20",
    max_duration_sec: "50",
    max_queue_length: "20",
    pro_price_inr: "299",
    video_source_mode: "auto",
    api_pixabay_enabled: "true",
    api_pexels_enabled: "true",
    api_music_enabled: "true",
    api_hyperframes_enabled: "true",
    api_razorpay_enabled: "true",
    pixabay_api_key: "",
    coverr_api_key: "",
    pexels_api_key: "",
    ai_provider: "openai",
    ai_model: "gpt-4o-mini",
    openai_api_key: "",
    gemini_api_key: "",
    groq_api_key: "",
    nvidia_api_key: "",
    razorpay_key_id: "",
    razorpay_key_secret: "",
    razorpay_mode: "test",
    support_email: "support@honyme.ai",
    support_phone: "",
    instagram_url: "https://www.instagram.com/honyme.online?evlk=MW1oNnR0Mm00MXpzZA%3D%3D&utm_source=qr",
    upi_id: "",
    qr_image_data: "",
  };

  for (const [k, v] of Object.entries(defaults)) {
    await rawRun(
      `INSERT INTO honyme_settings (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT (key) DO NOTHING`,
      [k, v, nowIso]
    );
  }

  // Seed plans & internal worker sessions
  await rawRun(
    `INSERT INTO honyme_plans (plan_id, name, price, videos_per_day, max_seconds) VALUES (?, ?, ?, ?, ?) ON CONFLICT (plan_id) DO NOTHING`,
    ["free", "Free", 0, 0, 50]
  );
  await rawRun(
    `INSERT INTO honyme_plans (plan_id, name, price, videos_per_day, max_seconds) VALUES (?, ?, ?, ?, ?) ON CONFLICT (plan_id) DO NOTHING`,
    ["pro", "Honyme Pro", 299, 20, 50]
  );
  for (const w of [
    { id: "worker_01", label: "Internal Worker 01" },
    { id: "worker_02", label: "Internal Worker 02" },
  ]) {
    await rawRun(
      `INSERT INTO honyme_worker_sessions (session_id, status, last_used, account_label) VALUES (?, 'free', ?, ?) ON CONFLICT (session_id) DO NOTHING`,
      [w.id, nowIso, w.label]
    );
  }

  const adminRow = await rawGet<{ cnt: string | number }>(
    "SELECT COUNT(*) as cnt FROM honyme_users WHERE role = 'admin'"
  );
  if (Number(adminRow?.cnt || 0) === 0) {
    const adminEmail = (process.env.ADMIN_EMAIL || "rupu4086@gmail.com").trim().toLowerCase();
    const adminPass = process.env.ADMIN_PASSWORD || "Rupu@Honyme2026!";
    await rawRun(
      `INSERT INTO honyme_users (id, name, email, password_hash, role, plan, plan_status, plan_end_date, videos_today, videos_today_date, total_videos, created_at)
       VALUES (?, ?, ?, ?, 'admin', 'pro', 'active', '', 0, '', 0, ?)
       ON CONFLICT (email) DO NOTHING`,
      [
        generateId("usr"),
        "Rupu Admin",
        adminEmail,
        hashPassword(adminPass),
        nowIso,
      ]
    );
  }
}

export async function ensureDbReady(): Promise<void> {
  if (!globalThis.__honymeInitPromise) {
    globalThis.__honymeInitPromise = runSchemaAndSeeds().catch((err) => {
      globalThis.__honymeInitPromise = undefined;
      throw err;
    });
  }
  await globalThis.__honymeInitPromise;
}

export async function dbGet<T extends QueryResultRow>(
  sql: string,
  ...params: unknown[]
): Promise<T | undefined> {
  await ensureDbReady();
  return rawGet<T>(sql, params);
}

export async function dbAll<T extends QueryResultRow>(
  sql: string,
  ...params: unknown[]
): Promise<T[]> {
  await ensureDbReady();
  return rawAll<T>(sql, params);
}

export async function dbRun(sql: string, ...params: unknown[]): Promise<void> {
  await ensureDbReady();
  await rawRun(sql, params);
}

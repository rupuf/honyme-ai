import { dbAll, dbRun } from "./db";
import { AdminSettings, PublicSettings } from "@/types/honyme";

const SETTING_KEYS: Array<keyof AdminSettings> = [
  "site_name",
  "daily_free_limit",
  "pro_daily_limit",
  "max_duration_sec",
  "max_queue_length",
  "pro_price_inr",
  "video_source_mode",
  "api_pixabay_enabled",
  "api_pexels_enabled",
  "api_music_enabled",
  "api_hyperframes_enabled",
  "api_razorpay_enabled",
  "pixabay_api_key",
  "coverr_api_key",
  "pexels_api_key",
  "ai_provider",
  "ai_model",
  "openai_api_key",
  "gemini_api_key",
  "groq_api_key",
  "nvidia_api_key",
  "razorpay_key_id",
  "razorpay_key_secret",
  "razorpay_mode",
  "support_email",
  "support_phone",
  "instagram_url",
  "upi_id",
  "qr_image_data",
];

export async function getAllSettings(): Promise<AdminSettings> {
  const rows = await dbAll<{ key: string; value: string }>(
    "SELECT key, value FROM honyme_settings"
  );
  const map: Record<string, string> = {};
  for (const r of rows) map[r.key] = r.value;

  const prov = map.ai_provider;
  const ai_provider: AdminSettings["ai_provider"] =
    prov === "gemini" || prov === "groq" || prov === "nvidia" ? prov : "openai";

  const sourceMode = map.video_source_mode;
  const video_source_mode: AdminSettings["video_source_mode"] =
    sourceMode === "muse_only" || sourceMode === "hyperframes_only" ? sourceMode : "auto";

  return {
    site_name: map.site_name || "Honyme AI",
    daily_free_limit: map.daily_free_limit || "3",
    pro_daily_limit: map.pro_daily_limit || "20",
    max_duration_sec: map.max_duration_sec || "50",
    max_queue_length: map.max_queue_length || "20",
    pro_price_inr: map.pro_price_inr || "299",
    video_source_mode,
    api_pixabay_enabled: map.api_pixabay_enabled === "false" ? "false" : "true",
    api_pexels_enabled: map.api_pexels_enabled === "false" ? "false" : "true",
    api_music_enabled: map.api_music_enabled === "false" ? "false" : "true",
    api_hyperframes_enabled: map.api_hyperframes_enabled === "false" ? "false" : "true",
    api_razorpay_enabled: map.api_razorpay_enabled === "false" ? "false" : "true",
    pixabay_api_key: map.pixabay_api_key || "",
    coverr_api_key: map.coverr_api_key || "",
    pexels_api_key: map.pexels_api_key || "",
    ai_provider,
    ai_model: map.ai_model || "gpt-4o-mini",
    openai_api_key: map.openai_api_key || "",
    gemini_api_key: map.gemini_api_key || "",
    groq_api_key: map.groq_api_key || "",
    nvidia_api_key: map.nvidia_api_key || "",
    razorpay_key_id: map.razorpay_key_id || "",
    razorpay_key_secret: map.razorpay_key_secret || "",
    razorpay_mode: map.razorpay_mode === "live" ? "live" : "test",
    support_email: map.support_email || "support@honyme.ai",
    support_phone: map.support_phone || "",
    instagram_url:
      map.instagram_url ||
      "https://www.instagram.com/honyme.online?evlk=MW1oNnR0Mm00MXpzZA%3D%3D&utm_source=qr",
    upi_id: map.upi_id || "",
    qr_image_data: map.qr_image_data || "",
  };
}

export async function getPublicSettings(): Promise<PublicSettings> {
  const s = await getAllSettings();
  return {
    siteName: s.site_name,
    dailyFreeLimit: Math.max(1, Number.parseInt(s.daily_free_limit, 10) || 3),
    maxDurationSec: Math.min(60, Math.max(15, Number.parseInt(s.max_duration_sec, 10) || 50)),
    proPriceInr: Math.max(1, Number.parseInt(s.pro_price_inr, 10) || 299),
    pixabayConfigured: Boolean(s.pixabay_api_key.trim() || process.env.PIXABAY_API_KEY),
    coverrConfigured: Boolean(s.coverr_api_key.trim() || process.env.COVERR_API_KEY),
    aiConfigured: Boolean(
      s.openai_api_key.trim() ||
        s.gemini_api_key.trim() ||
        s.groq_api_key.trim() ||
        s.nvidia_api_key.trim()
    ),
    razorpayConfigured: Boolean(
      s.razorpay_key_id.trim().startsWith("rzp_") && s.razorpay_key_secret.trim()
    ),
    razorpayEnabled: s.api_razorpay_enabled !== "false",
    razorpayMode: s.razorpay_mode,
    supportEmail: s.support_email,
    supportPhone: s.support_phone,
    instagramUrl: s.instagram_url,
    upiId: s.upi_id,
    qrImageData: s.qr_image_data,
  };
}

export async function updateSettings(partial: Partial<AdminSettings>): Promise<AdminSettings> {
  const nowIso = new Date().toISOString();
  for (const key of SETTING_KEYS) {
    if (partial[key] !== undefined) {
      await dbRun(
        `INSERT INTO honyme_settings (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at`,
        key,
        String(partial[key]).trim(),
        nowIso
      );
    }
  }
  return getAllSettings();
}

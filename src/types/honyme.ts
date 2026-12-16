export type AspectFormat = "9:16" | "1:1" | "16:9";
export type TemplateKind = "Reel" | "Shorts" | "Ad" | "Story" | "Facts" | "Motivation";
export type CaptionStyleId = "bold-pop" | "karaoke-gold" | "minimal-clean" | "neon-box";
export type CaptionScriptMode = "roman" | "devanagari";
export type TransitionKind = "cut" | "fade" | "slide";
export type ExportQuality = "720p" | "1080p";
export type ClipSource = "pixabay" | "coverr" | "nasa" | "archive" | "wikimedia" | "upload";

export interface StockClip {
  id: string;
  source: ClipSource;
  mediaType: "video" | "image";
  title: string;
  thumbnailUrl: string;
  videoUrl: string;
  durationSec: number;
  width: number;
  height: number;
  license: string;
  credit: string;
  author?: string;
  sourcePageUrl?: string;
}

export interface SceneItem {
  id: string;
  index: number;
  text: string;
  durationSec: number;
  keywords: string[];
  isHook: boolean;
  transition: TransitionKind;
  selectedClip: StockClip | null;
  options: StockClip[];
  customQuery?: string;
}

export interface CreditEntry {
  sceneIndex: number;
  source: ClipSource;
  title: string;
  credit: string;
  license: string;
  sourcePageUrl?: string;
}

export interface HonymeProject {
  id: string;
  userId: string;
  title: string;
  script: string;
  format: AspectFormat;
  template: TemplateKind;
  captionStyle: CaptionStyleId;
  captionScriptMode: CaptionScriptMode;
  exportQuality: ExportQuality;
  bgMusicId: string;
  totalDurationSec: number;
  scenes: SceneItem[];
  createdAt: string;
  updatedAt: string;
}

export interface UserPublic {
  id: string;
  name: string;
  email: string;
  role: "user" | "admin";
  plan: "free" | "pro";
  videosToday: number;
  totalVideos: number;
  createdAt: string;
}

export interface AccessState {
  canExport: boolean;
  dailyUsed: number;
  dailyLimit: number;
  remainingToday: number;
  isPro: boolean;
  watermark: boolean;
  maxQuality: ExportQuality;
  reason?: string;
}

export type VideoSourceMode = "auto" | "muse_only" | "hyperframes_only";
export type JobStatus = "queued" | "writing_html" | "rendering" | "ready" | "failed";

export interface AdminSettings {
  site_name: string;
  daily_free_limit: string;
  pro_daily_limit: string;
  max_duration_sec: string;
  max_queue_length: string;
  pro_price_inr: string;
  video_source_mode: VideoSourceMode;
  api_pixabay_enabled: string;
  api_pexels_enabled: string;
  api_music_enabled: string;
  api_hyperframes_enabled: string;
  api_razorpay_enabled: string;
  pixabay_api_key: string;
  coverr_api_key: string;
  pexels_api_key: string;
  ai_provider: "openai" | "gemini" | "groq" | "nvidia";
  ai_model: string;
  openai_api_key: string;
  gemini_api_key: string;
  groq_api_key: string;
  nvidia_api_key: string;
  razorpay_key_id: string;
  razorpay_key_secret: string;
  razorpay_mode: "test" | "live";
  support_email: string;
  support_phone: string;
  instagram_url: string;
  upi_id: string;
  qr_image_data: string;
}

export interface PublicSettings {
  siteName: string;
  dailyFreeLimit: number;
  maxDurationSec: number;
  proPriceInr: number;
  pixabayConfigured: boolean;
  coverrConfigured: boolean;
  aiConfigured: boolean;
  razorpayConfigured: boolean;
  razorpayEnabled: boolean;
  razorpayMode: "test" | "live";
  supportEmail: string;
  supportPhone: string;
  instagramUrl: string;
  upiId: string;
  qrImageData: string;
}

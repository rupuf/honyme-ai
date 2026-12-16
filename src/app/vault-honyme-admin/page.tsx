"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Check,
  Cpu,
  Database,
  Download,
  Flag,
  KeyRound,
  Layers,
  Loader2,
  Plus,
  QrCode,
  Save,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import { useAuth } from "@/components/AuthProvider";
import { AdminSettings, UserPublic, VideoSourceMode } from "@/types/honyme";

interface ReportedClipRow {
  id: string;
  user_id: string;
  clip_id: string;
  source: string;
  title: string;
  reason: string;
  created_at: string;
}

interface WorkerSessionRow {
  session_id: string;
  status: "free" | "busy" | "off";
  last_used: string;
  account_label: string;
}

interface JobRow {
  job_id: string;
  user_id: string;
  user_email: string | null;
  session_id: string;
  prompt: string;
  format: string;
  status: string;
  video_source: string;
  video_url: string | null;
  created_at: string;
}

interface PlanRow {
  plan_id: string;
  name: string;
  price: number;
  videos_per_day: number;
  max_seconds: number;
}

interface QrPaymentRow {
  id: string;
  user_id: string;
  user_email: string;
  plan_id: string;
  plan_name: string;
  amount_inr: number;
  utr_note: string;
  screenshot_data: string;
  status: string;
  created_at: string;
}

interface OverviewData {
  kpis: {
    totalUsers: number;
    proUsers: number;
    totalProjects: number;
    totalExports: number;
    cachedKeywords: number;
    reportedClips: number;
    activeJobs: number;
  };
  users: UserPublic[];
  reports: ReportedClipRow[];
  workerSessions: WorkerSessionRow[];
  jobs: JobRow[];
  plans: PlanRow[];
  qrPayments: QrPaymentRow[];
  settings: AdminSettings;
}

const AI_MODELS: Record<AdminSettings["ai_provider"], string[]> = {
  openai: ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4o"],
  gemini: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"],
  groq: ["llama-3.3-70b-versatile", "meta-llama/llama-4-scout-17b-16e-instruct"],
  nvidia: ["nvidia/nemotron-3.5-lightning-30b-a3b", "qwen/qwen4-35b-a3b"],
};

export default function SecretHonymeAdminPage() {
  const { user, loading, refreshAuth } = useAuth();
  const [data, setData] = useState<OverviewData | null>(null);
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [newWorkerId, setNewWorkerId] = useState("");
  const [newPlanName, setNewPlanName] = useState("");
  const [newPlanPrice, setNewPlanPrice] = useState("499");
  const [newPlanDaily, setNewPlanDaily] = useState("50");
  const [newPlanSec, setNewPlanSec] = useState("50");
  const [selectedJob, setSelectedJob] = useState<JobRow | null>(null);
  const [uploadingJobId, setUploadingJobId] = useState<string | null>(null);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewScreenshot, setPreviewScreenshot] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const loadOverview = async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as OverviewData;
      setData(json);
      setSettings(json.settings);
      setSelectedJob((prev) =>
        prev ? json.jobs.find((j) => j.job_id === prev.job_id) || prev : null
      );
    }
  };

  const uploadJobMp4 = async (jobId: string, file?: File | null) => {
    if (!file) return;
    setUploadError(null);
    if (!file.name.toLowerCase().endsWith(".mp4") && file.type !== "video/mp4") {
      setUploadError("Only MP4 video files (.mp4) are allowed.");
      return;
    }
    if (file.size > 500 * 1024 * 1024) {
      setUploadError("File exceeds maximum allowed size of 500MB.");
      return;
    }

    setUploadingJobId(jobId);
    setUploadPct(0);
    const CHUNK_SIZE = 2 * 1024 * 1024;
    const totalChunks = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));

    try {
      for (let i = 0; i < totalChunks; i++) {
        const start = i * CHUNK_SIZE;
        const end = Math.min(file.size, start + CHUNK_SIZE);
        const blob = file.slice(start, end);
        const fd = new FormData();
        fd.append("file", blob, file.name);
        fd.append("fileName", file.name);
        fd.append("mimeType", file.type || "video/mp4");
        fd.append("totalSize", String(file.size));
        fd.append("chunkIndex", String(i));
        fd.append("totalChunks", String(totalChunks));

        const res = await fetch(`/api/admin/jobs/${encodeURIComponent(jobId)}/upload`, {
          method: "POST",
          body: fd,
        });
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || "Upload failed.");
        }
        setUploadPct(Math.round(((i + 1) / totalChunks) * 100));
      }
      setMsg(`Video uploaded to ${jobId} (READY)`);
      await loadOverview();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploadingJobId(null);
    }
  };

  useEffect(() => {
    if (!loading && user?.role === "admin") {
      loadOverview();
    }
  }, [loading, user]);

  const saveSettings = async () => {
    if (!settings) return;
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        const j = await res.json();
        setSettings(j.settings);
        await refreshAuth();
        setMsg("Settings saved!");
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleUserPlan = async (u: UserPublic) => {
    const nextPlan = u.plan === "pro" ? "free" : "pro";
    await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: u.id, plan: nextPlan }),
    });
    await loadOverview();
  };

  const toggleWorkerStatus = async (w: WorkerSessionRow) => {
    const next = w.status === "off" ? "free" : "off";
    await fetch("/api/admin/sessions", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: w.session_id, status: next }),
    });
    await loadOverview();
  };

  const addWorkerSession = async () => {
    if (!newWorkerId.trim()) return;
    await fetch("/api/admin/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId: newWorkerId.trim(), accountLabel: newWorkerId.trim() }),
    });
    setNewWorkerId("");
    await loadOverview();
  };

  const addOrUpdatePlan = async () => {
    if (!newPlanName.trim()) return;
    await fetch("/api/admin/plans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newPlanName.trim(),
        price: Number(newPlanPrice) || 299,
        videos_per_day: Number(newPlanDaily) || 20,
        max_seconds: Number(newPlanSec) || 50,
      }),
    });
    setNewPlanName("");
    await loadOverview();
  };

  const deletePlan = async (planId: string) => {
    await fetch(`/api/admin/plans?planId=${encodeURIComponent(planId)}`, {
      method: "DELETE",
    });
    await loadOverview();
  };

  const reviewQrPayment = async (id: string, action: "approve" | "reject") => {
    await fetch("/api/admin/qr-payments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    setMsg(action === "approve" ? "QR Payment approved & Pro activated!" : "QR Payment rejected.");
    await loadOverview();
  };

  const handleAdminQrUpload = (file?: File | null) => {
    if (!file || !settings) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setSettings({ ...settings, qr_image_data: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050506] text-zinc-400">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  if (!user || user.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#050506] text-[#F5F5F2]">
        <Navbar />
        <main className="mx-auto max-w-md px-4 py-20 text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-[#FF5A1F]" />
          <h1 className="mt-4 text-xl font-bold">Admin Access Required</h1>
          <p className="mt-2 text-xs text-zinc-400">
            Please sign in with your administrator account.
          </p>
          <Link
            href="/login"
            className="mt-5 inline-block rounded-xl bg-[#FF5A1F] px-5 py-2.5 text-xs font-extrabold text-black"
          >
            Sign In
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050506] text-[#F5F5F2]">
      <Navbar />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white">Honyme AI Admin Vault</h1>
            <p className="text-xs text-zinc-400">
              Worker Sessions, Queue Jobs, Video Source Routing, API ON/OFF Toggles &amp; Billing
            </p>
          </div>
          {msg && <span className="text-xs font-bold text-emerald-400">{msg}</span>}
        </div>

        {/* KPIs */}
        {data && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {[
              { label: "Total Users", val: data.kpis.totalUsers },
              { label: "Pro Users", val: data.kpis.proUsers },
              { label: "Active Jobs", val: data.kpis.activeJobs },
              { label: "Total Jobs", val: data.jobs.length },
              { label: "Total Exports", val: data.kpis.totalExports },
              { label: "Cached Queries", val: data.kpis.cachedKeywords },
              { label: "Reported Clips", val: data.kpis.reportedClips },
            ].map((k) => (
              <div
                key={k.label}
                className="rounded-xl border border-white/[0.08] bg-[#0A0A0D] p-4"
              >
                <div className="text-[11px] text-zinc-400">{k.label}</div>
                <div className="mt-1 font-mono text-2xl font-bold text-white">{k.val}</div>
              </div>
            ))}
          </div>
        )}

        {/* Settings */}
        {settings && (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Limits, Video Source Mode & API ON/OFF */}
            <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0A0A0D] p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <Database className="h-4 w-4 text-[#FF5A1F]" />
                <span>Queue Limits, Video Source &amp; API ON/OFF</span>
              </h2>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">Pro Daily Limit</label>
                  <input
                    type="number"
                    value={settings.pro_daily_limit}
                    onChange={(e) =>
                      setSettings({ ...settings, pro_daily_limit: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#050506] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">Max Sec (50s)</label>
                  <input
                    type="number"
                    value={settings.max_duration_sec}
                    onChange={(e) =>
                      setSettings({ ...settings, max_duration_sec: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#050506] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">Max Queue</label>
                  <input
                    type="number"
                    value={settings.max_queue_length}
                    onChange={(e) =>
                      setSettings({ ...settings, max_queue_length: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#050506] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">Pro Price (₹)</label>
                  <input
                    type="number"
                    value={settings.pro_price_inr}
                    onChange={(e) =>
                      setSettings({ ...settings, pro_price_inr: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#050506] px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold text-zinc-300">
                  Video Source Routing Mode
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "auto", label: "Auto (Muse → HF)" },
                      { id: "muse_only", label: "Muse Only" },
                      { id: "hyperframes_only", label: "HyperFrames Only" },
                    ] as Array<{ id: VideoSourceMode; label: string }>
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSettings({ ...settings, video_source_mode: m.id })}
                      className={`rounded-xl border py-2 text-[11px] font-bold ${
                        settings.video_source_mode === m.id
                          ? "border-[#FF5A1F] bg-[#FF5A1F]/20 text-white"
                          : "border-white/10 bg-[#050506] text-zinc-400"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-semibold text-zinc-300">
                  API ON / OFF Switches
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: "api_pixabay_enabled", label: "Pixabay API" },
                      { key: "api_pexels_enabled", label: "Pexels API" },
                      { key: "api_music_enabled", label: "Music API" },
                      { key: "api_hyperframes_enabled", label: "HyperFrames Render" },
                      { key: "api_razorpay_enabled", label: "Razorpay Direct Pay" },
                    ] as const
                  ).map((item) => {
                    const isOn = settings[item.key] !== "false";
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() =>
                          setSettings({
                            ...settings,
                            [item.key]: isOn ? "false" : "true",
                          })
                        }
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-bold ${
                          isOn
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                            : "border-rose-500/30 bg-rose-500/10 text-rose-300"
                        }`}
                      >
                        <span>{item.label}</span>
                        <span>{isOn ? "ON" : "OFF"}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">Pixabay API Key</label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={settings.pixabay_api_key}
                  onChange={(e) =>
                    setSettings({ ...settings, pixabay_api_key: e.target.value })
                  }
                  placeholder="New Pixabay API Key"
                  className="w-full rounded-xl border border-white/10 bg-[#050506] px-3 py-2 font-mono text-xs text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">Pexels API Key (Optional)</label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={settings.pexels_api_key}
                  onChange={(e) =>
                    setSettings({ ...settings, pexels_api_key: e.target.value })
                  }
                  placeholder="Pexels API Key"
                  className="w-full rounded-xl border border-white/10 bg-[#050506] px-3 py-2 font-mono text-xs text-white"
                />
              </div>
            </div>

            {/* AI Engine & Razorpay */}
            <div className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0A0A0D] p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <KeyRound className="h-4 w-4 text-[#FF5A1F]" />
                <span>AI Scene Engine &amp; Razorpay</span>
              </h2>

              <div className="grid grid-cols-4 gap-2">
                {(["openai", "gemini", "groq", "nvidia"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() =>
                      setSettings({
                        ...settings,
                        ai_provider: p,
                        ai_model: AI_MODELS[p][0],
                      })
                    }
                    className={`rounded-xl border py-2 text-xs font-bold uppercase ${
                      settings.ai_provider === p
                        ? "border-[#FF5A1F] bg-[#FF5A1F]/20 text-white"
                        : "border-white/10 bg-[#050506] text-zinc-400"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">Active Model</label>
                <select
                  value={settings.ai_model}
                  onChange={(e) => setSettings({ ...settings, ai_model: e.target.value })}
                  className="w-full rounded-xl border border-white/10 bg-[#050506] px-3 py-2 text-xs text-white"
                >
                  {AI_MODELS[settings.ai_provider].map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">
                  {settings.ai_provider.toUpperCase()} API Key
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={
                    settings.ai_provider === "openai"
                      ? settings.openai_api_key
                      : settings.ai_provider === "gemini"
                        ? settings.gemini_api_key
                        : settings.ai_provider === "groq"
                          ? settings.groq_api_key
                          : settings.nvidia_api_key
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (settings.ai_provider === "openai")
                      setSettings({ ...settings, openai_api_key: val });
                    else if (settings.ai_provider === "gemini")
                      setSettings({ ...settings, gemini_api_key: val });
                    else if (settings.ai_provider === "groq")
                      setSettings({ ...settings, groq_api_key: val });
                    else setSettings({ ...settings, nvidia_api_key: val });
                  }}
                  placeholder="Paste API key..."
                  className="w-full rounded-xl border border-white/10 bg-[#050506] px-3 py-2 font-mono text-xs text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">
                  Razorpay Key ID (`rzp_test_...` / `rzp_live_...`)
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  value={settings.razorpay_key_id}
                  onChange={(e) =>
                    setSettings({ ...settings, razorpay_key_id: e.target.value })
                  }
                  placeholder="rzp_test_..."
                  className="w-full rounded-xl border border-white/10 bg-[#050506] px-3 py-2 font-mono text-xs text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">
                  Razorpay Key Secret
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={settings.razorpay_key_secret}
                  onChange={(e) =>
                    setSettings({ ...settings, razorpay_key_secret: e.target.value })
                  }
                  placeholder="Razorpay Key Secret"
                  className="w-full rounded-xl border border-white/10 bg-[#050506] px-3 py-2 font-mono text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(["test", "live"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setSettings({ ...settings, razorpay_mode: m })}
                    className={`rounded-xl border py-2 text-[11px] font-bold uppercase ${
                      settings.razorpay_mode === m
                        ? "border-[#FF5A1F] bg-[#FF5A1F]/20 text-white"
                        : "border-white/10 bg-[#050506] text-zinc-400"
                    }`}
                  >
                    Razorpay {m} Mode
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">Support Email</label>
                  <input
                    type="email"
                    value={settings.support_email}
                    onChange={(e) =>
                      setSettings({ ...settings, support_email: e.target.value })
                    }
                    placeholder="support@honyme.ai"
                    className="w-full rounded-xl border border-white/10 bg-[#050506] px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">
                    Support Phone / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={settings.support_phone}
                    onChange={(e) =>
                      setSettings({ ...settings, support_phone: e.target.value })
                    }
                    placeholder="+91 9876543210"
                    className="w-full rounded-xl border border-white/10 bg-[#050506] px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">Instagram URL</label>
                <input
                  type="url"
                  value={settings.instagram_url}
                  onChange={(e) =>
                    setSettings({ ...settings, instagram_url: e.target.value })
                  }
                  placeholder="https://www.instagram.com/honyme.online..."
                  className="w-full rounded-xl border border-white/10 bg-[#050506] px-3 py-2 text-xs text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">
                    Manual UPI ID (For QR Pay)
                  </label>
                  <input
                    type="text"
                    value={settings.upi_id}
                    onChange={(e) =>
                      setSettings({ ...settings, upi_id: e.target.value })
                    }
                    placeholder="yourname@okaxis"
                    className="w-full rounded-xl border border-white/10 bg-[#050506] px-3 py-2 font-mono text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">
                    Upload Payment QR Image
                  </label>
                  <label className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-bold text-white hover:bg-white/[0.1]">
                    <QrCode className="h-3.5 w-3.5 text-[#FF5A1F]" />
                    <span>{settings.qr_image_data ? "QR Uploaded ✓" : "Upload QR"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleAdminQrUpload(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>

              <button
                type="button"
                onClick={saveSettings}
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5A1F] py-3 text-xs font-extrabold text-black hover:bg-orange-400 disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                <span>Save All Settings</span>
              </button>
            </div>
          </div>
        )}

        {/* Manual QR Payments (Verify & Activate) */}
        {data && (data.qrPayments?.length || 0) > 0 && (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0D] p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
              <QrCode className="h-4 w-4 text-[#FF5A1F]" />
              <span>Manual QR Payments ({data.qrPayments.length})</span>
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-zinc-400">
                    <th className="py-2 pr-3">User Email</th>
                    <th className="py-2 pr-3">Plan / Amount</th>
                    <th className="py-2 pr-3">UTR Note</th>
                    <th className="py-2 pr-3">Screenshot</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {data.qrPayments.map((qp) => (
                    <tr key={qp.id}>
                      <td className="py-2 pr-3 font-semibold text-white">{qp.user_email}</td>
                      <td className="py-2 pr-3 font-mono">
                        {qp.plan_name} (₹{qp.amount_inr})
                      </td>
                      <td className="py-2 pr-3 text-zinc-400">{qp.utr_note || "—"}</td>
                      <td className="py-2 pr-3">
                        <button
                          type="button"
                          onClick={() => setPreviewScreenshot(qp.screenshot_data)}
                          className="rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-bold text-[#FF5A1F] hover:bg-white/[0.1]"
                        >
                          View Screenshot
                        </button>
                      </td>
                      <td className="py-2 pr-3 font-mono text-[11px] uppercase">
                        <span
                          className={
                            qp.status === "approved"
                              ? "text-emerald-300"
                              : qp.status === "rejected"
                                ? "text-rose-400"
                                : "text-amber-300"
                          }
                        >
                          {qp.status}
                        </span>
                      </td>
                      <td className="py-2">
                        {qp.status === "pending" && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => reviewQrPayment(qp.id, "approve")}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-black hover:bg-emerald-400"
                            >
                              <Check className="h-3 w-3" />
                              <span>Approve &amp; Activate</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => reviewQrPayment(qp.id, "reject")}
                              className="rounded-lg border border-rose-500/40 px-2 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-500/15"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Subscription Plans Manager */}
        {data && (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0D] p-5 space-y-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <Layers className="h-4 w-4 text-[#FF5A1F]" />
              <span>Subscription Plans ({data.plans?.length || 0})</span>
            </h2>

            <div className="grid gap-2 sm:grid-cols-5">
              <input
                type="text"
                value={newPlanName}
                onChange={(e) => setNewPlanName(e.target.value)}
                placeholder="Plan Name (e.g. Agency)"
                className="rounded-xl border border-white/10 bg-[#050506] px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                value={newPlanPrice}
                onChange={(e) => setNewPlanPrice(e.target.value)}
                placeholder="Price ₹"
                className="rounded-xl border border-white/10 bg-[#050506] px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                value={newPlanDaily}
                onChange={(e) => setNewPlanDaily(e.target.value)}
                placeholder="Videos / Day"
                className="rounded-xl border border-white/10 bg-[#050506] px-3 py-2 text-xs text-white"
              />
              <input
                type="number"
                value={newPlanSec}
                onChange={(e) => setNewPlanSec(e.target.value)}
                placeholder="Max Sec (50)"
                className="rounded-xl border border-white/10 bg-[#050506] px-3 py-2 text-xs text-white"
              />
              <button
                type="button"
                onClick={addOrUpdatePlan}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#FF5A1F] px-3 py-2 text-xs font-extrabold text-black hover:bg-orange-400"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add / Update Plan</span>
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              {(data.plans || []).map((pl) => (
                <div
                  key={pl.plan_id}
                  className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#050506] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-bold text-white">
                      {pl.name} — ₹{pl.price}/mo
                    </div>
                    <div className="text-[10px] text-zinc-400">
                      {pl.videos_per_day} videos/day • {pl.max_seconds}s max
                    </div>
                  </div>
                  {pl.plan_id !== "free" && pl.plan_id !== "pro" && (
                    <button
                      type="button"
                      onClick={() => deletePlan(pl.plan_id)}
                      className="rounded p-1 text-zinc-500 hover:text-rose-400"
                      title="Delete plan"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Internal Worker Sessions (Admin Only) */}
        {data && (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0D] p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <Cpu className="h-4 w-4 text-[#FF5A1F]" />
                <span>Internal Worker Sessions ({data.workerSessions.length})</span>
              </h2>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newWorkerId}
                  onChange={(e) => setNewWorkerId(e.target.value)}
                  placeholder="worker_03"
                  className="rounded-lg border border-white/10 bg-[#050506] px-3 py-1.5 font-mono text-xs text-white"
                />
                <button
                  type="button"
                  onClick={addWorkerSession}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Worker</span>
                </button>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {data.workerSessions.map((w) => (
                <div
                  key={w.session_id}
                  className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#050506] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-mono font-bold text-white">{w.session_id}</div>
                    <div className="text-[10px] text-zinc-500">{w.account_label}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleWorkerStatus(w)}
                    className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase ${
                      w.status === "free"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : w.status === "busy"
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-rose-500/20 text-rose-300"
                    }`}
                  >
                    {w.status}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent Video Jobs */}
        {data && (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0D] p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <Activity className="h-4 w-4 text-[#FF5A1F]" />
                <span>Video Generation Jobs ({data.jobs.length})</span>
              </h2>
              {uploadError && (
                <span className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-300">
                  {uploadError}
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-zinc-400">
                    <th className="py-2 pr-3">Job ID</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Upload Video</th>
                    <th className="py-2 pr-3">Video Source</th>
                    <th className="py-2 pr-3">Worker</th>
                    <th className="py-2">Prompt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {data.jobs.map((j) => (
                    <tr key={j.job_id}>
                      <td className="py-2 pr-3 font-mono text-[11px]">
                        <button
                          type="button"
                          onClick={() => setSelectedJob(j)}
                          className="text-[#FF5A1F] underline hover:text-orange-400"
                        >
                          {j.job_id}
                        </button>
                      </td>
                      <td className="py-2 pr-3 font-mono text-[11px] uppercase">
                        <span
                          className={
                            j.status === "ready"
                              ? "text-emerald-300"
                              : j.status === "failed"
                                ? "text-rose-400"
                                : "text-amber-300"
                          }
                        >
                          {j.status}
                        </span>
                      </td>
                      <td className="py-2 pr-3">
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-white/[0.12]">
                          {uploadingJobId === j.job_id ? (
                            <>
                              <Loader2 className="h-3 w-3 animate-spin" />
                              <span>{uploadPct}%</span>
                            </>
                          ) : (
                            <>
                              <Upload className="h-3 w-3 text-[#FF5A1F]" />
                              <span>Upload Video</span>
                            </>
                          )}
                          <input
                            type="file"
                            accept=".mp4,video/mp4"
                            className="hidden"
                            onChange={(e) => {
                              uploadJobMp4(j.job_id, e.target.files?.[0]);
                              e.target.value = "";
                            }}
                          />
                        </label>
                      </td>
                      <td className="py-2 pr-3 font-mono text-[11px] text-amber-300">
                        {j.video_source}
                      </td>
                      <td className="py-2 pr-3 font-mono text-[11px] text-zinc-400">
                        {j.session_id}
                      </td>
                      <td className="max-w-xs truncate py-2 text-zinc-300">{j.prompt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Users Table */}
        {data && (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0D] p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
              <Users className="h-4 w-4 text-[#FF5A1F]" />
              <span>Users &amp; Plans ({data.users.length})</span>
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-zinc-400">
                    <th className="py-2 pr-3">Name</th>
                    <th className="py-2 pr-3">Email</th>
                    <th className="py-2 pr-3">Plan</th>
                    <th className="py-2 pr-3">Today / Total</th>
                    <th className="py-2">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {data.users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2 pr-3 font-semibold text-white">{u.name}</td>
                      <td className="py-2 pr-3 text-zinc-400">{u.email}</td>
                      <td className="py-2 pr-3 font-mono text-[11px] uppercase">{u.plan}</td>
                      <td className="py-2 pr-3 font-mono">
                        {u.videosToday} / {u.totalVideos}
                      </td>
                      <td className="py-2">
                        {u.role !== "admin" && (
                          <button
                            type="button"
                            onClick={() => toggleUserPlan(u)}
                            className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-white/10"
                          >
                            Switch to {u.plan === "pro" ? "Free" : "Pro"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Reported Clips */}
        {data && data.reports.length > 0 && (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0A0A0D] p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
              <Flag className="h-4 w-4 text-rose-400" />
              <span>Reported Clips ({data.reports.length})</span>
            </h2>
            <div className="space-y-2 text-xs">
              {data.reports.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#050506] px-3 py-2"
                >
                  <div>
                    <span className="font-bold text-white">
                      [{r.source}] {r.title}
                    </span>
                    <span className="ml-2 text-zinc-400">
                      ({r.clip_id}) — {r.reason}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-zinc-500">
                    {new Date(r.created_at).toLocaleDateString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Job Detail Modal */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#0D0D10] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-xs font-bold text-[#FF5A1F]">
                  {selectedJob.job_id}
                </div>
                <div className="text-xs text-zinc-400">
                  User: {selectedJob.user_email || selectedJob.user_id}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedJob(null)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-[#050506] p-3 text-xs">
              <div>
                <div className="text-[10px] text-zinc-500">Status</div>
                <div className="font-mono font-bold uppercase text-emerald-300">
                  {selectedJob.status}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-zinc-500">Video Source</div>
                <div className="font-mono font-bold text-amber-300">
                  {selectedJob.video_source}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-zinc-500">Worker</div>
                <div className="font-mono font-bold text-zinc-200">
                  {selectedJob.session_id}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1 text-[11px] font-semibold text-zinc-400">Prompt</div>
              <div className="max-h-28 overflow-y-auto rounded-xl border border-white/10 bg-[#050506] p-3 text-xs text-zinc-200">
                {selectedJob.prompt}
              </div>
            </div>

            {selectedJob.video_url && selectedJob.video_url.includes("/file") && (
              <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                <video
                  src={selectedJob.video_url}
                  controls
                  className="max-h-56 w-full rounded-lg bg-black"
                />
                <a
                  href={`${selectedJob.video_url}?download=1`}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500 py-2 text-xs font-bold text-black hover:bg-emerald-400"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download Final Video</span>
                </a>
              </div>
            )}

            <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#FF5A1F] py-2.5 text-xs font-extrabold text-black hover:bg-orange-400">
              {uploadingJobId === selectedJob.job_id ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Uploading MP4 ({uploadPct}%)...</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  <span>Upload MP4 Video (Max 500MB)</span>
                </>
              )}
              <input
                type="file"
                accept=".mp4,video/mp4"
                className="hidden"
                onChange={(e) => {
                  uploadJobMp4(selectedJob.job_id, e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
        </div>
      )}

      {/* Screenshot Preview Modal */}
      {previewScreenshot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
          <div className="relative max-w-md rounded-2xl border border-white/15 bg-[#0D0D10] p-4">
            <button
              type="button"
              onClick={() => setPreviewScreenshot(null)}
              className="absolute right-3 top-3 rounded-lg bg-black/70 p-1 text-zinc-300 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={previewScreenshot}
              alt="Payment Screenshot"
              className="max-h-[75vh] w-full rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Database,
  Flag,
  KeyRound,
  Loader2,
  Save,
  ShieldCheck,
  Users,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import { useAuth } from "@/components/AuthProvider";
import { AdminSettings, UserPublic } from "@/types/honyme";

interface ReportedClipRow {
  id: string;
  user_id: string;
  clip_id: string;
  source: string;
  title: string;
  reason: string;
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
  };
  users: UserPublic[];
  reports: ReportedClipRow[];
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
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const loadOverview = async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as OverviewData;
      setData(json);
      setSettings(json.settings);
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

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#060607] text-zinc-400">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  if (!user || user.role !== "admin") {
    return (
      <div className="min-h-screen bg-[#060607] text-[#F5F5F2]">
        <Navbar />
        <main className="mx-auto max-w-md px-4 py-20 text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-[#FF5A1F]" />
          <h1 className="mt-4 text-xl font-bold">Admin Access Required</h1>
          <p className="mt-2 text-xs text-zinc-400">
            Please sign in with the administrator account (`admin@honyme.ai`).
          </p>
          <Link
            href="/login"
            className="mt-5 inline-block rounded-xl bg-[#FF5A1F] px-5 py-2.5 text-xs font-extrabold text-black"
          >
            Go to Login
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#060607] text-[#F5F5F2]">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-white">Honyme AI Admin Vault</h1>
            <p className="text-xs text-zinc-400">
              Users, Daily Limits, Stock Clip Keys, AI Provider &amp; Reported Clips
            </p>
          </div>
          {msg && <span className="text-xs font-bold text-emerald-400">{msg}</span>}
        </div>

        {/* KPIs */}
        {data && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: "Total Users", val: data.kpis.totalUsers },
              { label: "Pro Users", val: data.kpis.proUsers },
              { label: "Saved Projects", val: data.kpis.totalProjects },
              { label: "Total Exports", val: data.kpis.totalExports },
              { label: "Cached Queries", val: data.kpis.cachedKeywords },
              { label: "Reported Clips", val: data.kpis.reportedClips },
            ].map((k) => (
              <div
                key={k.label}
                className="rounded-xl border border-white/[0.08] bg-[#0D0D10] p-4"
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
            {/* Stock APIs & Limits */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-5 space-y-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <Database className="h-4 w-4 text-[#FF5A1F]" />
                <span>Stock Clip APIs &amp; Limits</span>
              </h2>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] text-zinc-400">Daily Free Limit</label>
                  <input
                    type="number"
                    value={settings.daily_free_limit}
                    onChange={(e) =>
                      setSettings({ ...settings, daily_free_limit: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/10 bg-[#060607] px-3 py-2 text-xs text-white"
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
                    className="w-full rounded-xl border border-white/10 bg-[#060607] px-3 py-2 text-xs text-white"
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
                    className="w-full rounded-xl border border-white/10 bg-[#060607] px-3 py-2 text-xs text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">Pixabay API Key (Free)</label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={settings.pixabay_api_key}
                  onChange={(e) =>
                    setSettings({ ...settings, pixabay_api_key: e.target.value })
                  }
                  placeholder="Pixabay API Key"
                  className="w-full rounded-xl border border-white/10 bg-[#060607] px-3 py-2 font-mono text-xs text-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">Coverr API Key (Free)</label>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={settings.coverr_api_key}
                  onChange={(e) =>
                    setSettings({ ...settings, coverr_api_key: e.target.value })
                  }
                  placeholder="Coverr Bearer Token"
                  className="w-full rounded-xl border border-white/10 bg-[#060607] px-3 py-2 font-mono text-xs text-white"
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
                  className="w-full rounded-xl border border-white/10 bg-[#060607] px-3 py-2 font-mono text-xs text-white"
                />
              </div>
            </div>

            {/* AI Provider & Model Switch */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-5 space-y-4">
              <h2 className="flex items-center gap-2 text-sm font-bold text-white">
                <KeyRound className="h-4 w-4 text-[#FF5A1F]" />
                <span>AI Scene &amp; Script Engine</span>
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
                        : "border-white/10 bg-[#060607] text-zinc-400"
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
                  className="w-full rounded-xl border border-white/10 bg-[#060607] px-3 py-2 text-xs text-white"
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
                  className="w-full rounded-xl border border-white/10 bg-[#060607] px-3 py-2 font-mono text-xs text-white"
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
                  className="w-full rounded-xl border border-white/10 bg-[#060607] px-3 py-2 font-mono text-xs text-white"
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
                  className="w-full rounded-xl border border-white/10 bg-[#060607] px-3 py-2 font-mono text-xs text-white"
                />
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

        {/* Users Table */}
        {data && (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
              <Users className="h-4 w-4 text-[#FF5A1F]" />
              <span>Users ({data.users.length})</span>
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
                      <td className="py-2 pr-3 uppercase font-mono text-[11px]">{u.plan}</td>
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
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
              <Flag className="h-4 w-4 text-rose-400" />
              <span>Reported Clips ({data.reports.length})</span>
            </h2>
            <div className="space-y-2 text-xs">
              {data.reports.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#060607] px-3 py-2"
                >
                  <div>
                    <span className="font-bold text-white">[{r.source}] {r.title}</span>
                    <span className="ml-2 text-zinc-400">({r.clip_id}) — {r.reason}</span>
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
    </div>
  );
}

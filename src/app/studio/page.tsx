"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  EyeOff,
  Film,
  Flag,
  Layers,
  Loader2,
  Merge,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Save,
  Scissors,
  Search,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import PaywallModal from "@/components/PaywallModal";
import { useAuth } from "@/components/AuthProvider";
import {
  AspectFormat,
  CaptionScriptMode,
  CaptionStyleId,
  ExportQuality,
  SceneItem,
  StockClip,
  TransitionKind,
} from "@/types/honyme";
import { formatCaptionText } from "@/lib/hindiHelper";
import { renderProjectToMp4 } from "@/lib/ffmpegRenderer";

const FORMATS: Array<{ id: AspectFormat; label: string; sub: string }> = [
  { id: "9:16", label: "9:16", sub: "Reels / Shorts" },
  { id: "1:1", label: "1:1", sub: "Square Feed" },
  { id: "16:9", label: "16:9", sub: "YouTube" },
];
const CAPTION_STYLES: Array<{ id: CaptionStyleId; label: string }> = [
  { id: "bold-pop", label: "Bold Pop" },
  { id: "karaoke-gold", label: "Karaoke Gold" },
  { id: "minimal-clean", label: "Minimal Clean" },
  { id: "neon-box", label: "Neon Box" },
];

const SAMPLE_SCRIPT =
  "Most creators spend hours editing before realizing nobody watched past the first three seconds. When your visuals move with your voice, retention changes overnight. Paste your narrative here, direct every scene, and export in seconds.";

function StudioInner() {
  const searchParams = useSearchParams();
  const projectIdParam = searchParams.get("project");
  const { user, access, publicSettings, loading: authLoading, refreshAuth } = useAuth();

  const [projectId, setProjectId] = useState<string>("");
  const [title, setTitle] = useState("My 50s Creator Video");
  const [script, setScript] = useState(SAMPLE_SCRIPT);
  const [language, setLanguage] = useState<"Hinglish" | "English">("English");
  const [format, setFormat] = useState<AspectFormat>("9:16");
  const [captionStyle, setCaptionStyle] = useState<CaptionStyleId>("bold-pop");
  const [captionMode, setCaptionMode] = useState<CaptionScriptMode>("roman");
  const [exportQuality, setExportQuality] = useState<ExportQuality>("720p");
  const [scenes, setScenes] = useState<SceneItem[]>([]);
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);

  const [isSplitting, setIsSplitting] = useState(false);
  const [searchingSceneId, setSearchingSceneId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  // Voice recording (Web Speech API + MediaRecorder voiceover)
  const [isRecording, setIsRecording] = useState(false);
  const [voiceoverBlob, setVoiceoverBlob] = useState<Blob | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const speechRecRef = useRef<{ stop: () => void } | null>(null);

  // Render & Export
  const [isRendering, setIsRendering] = useState(false);
  const [renderPct, setRenderPct] = useState(0);
  const [renderMsg, setRenderMsg] = useState("");
  const [renderedUrl, setRenderedUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [payOpen, setPayOpen] = useState(false);

  // Live Job Queue & My Generated Videos (auto-polling without refresh)
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [activeJobStatus, setActiveJobStatus] = useState<string | null>(null);
  const [attachedVideoName, setAttachedVideoName] = useState<string | null>(null);
  const [myJobs, setMyJobs] = useState<
    Array<{
      jobId: string;
      prompt: string;
      format: string;
      status: string;
      videoUrl: string | null;
      sizeMb: number;
      createdAt: string;
    }>
  >([]);

  const fetchMyJobs = async () => {
    try {
      const res = await fetch("/api/video/my-jobs", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setMyJobs(data.jobs || []);
      }
    } catch {
      // non-fatal
    }
  };

  useEffect(() => {
    if (user && access?.isPro) {
      fetchMyJobs();
    }
  }, [user, access?.isPro]);

  // Auto-poll every 3s when a job is queued/rendering OR when user has any pending job
  useEffect(() => {
    const hasPending =
      (activeJobId && activeJobStatus && activeJobStatus !== "ready" && activeJobStatus !== "failed") ||
      myJobs.some((j) => j.status === "queued" || j.status === "writing_html" || j.status === "rendering");

    if (!user || !access?.isPro || !hasPending) return;

    const timer = window.setInterval(async () => {
      await fetchMyJobs();
      if (activeJobId) {
        try {
          const r = await fetch(`/api/video/${encodeURIComponent(activeJobId)}`, {
            cache: "no-store",
          });
          if (r.ok) {
            const d = await r.json();
            setActiveJobStatus(d.status);
            if (Array.isArray(d.scenes) && d.scenes.length > 0 && scenes.length === 0) {
              setScenes(d.scenes);
            }
            if (d.status === "ready" && d.render?.videoUrl) {
              setRenderedUrl(d.render.videoUrl);
            } else if (d.status === "failed" && d.error) {
              setErrorMsg(d.error);
            }
          }
        } catch {
          // ignore transient poll error
        }
      }
    }, 3000);

    return () => window.clearInterval(timer);
  }, [user, access?.isPro, activeJobId, activeJobStatus, myJobs, scenes.length]);

  const totalDuration = useMemo(
    () => Number(scenes.reduce((acc, s) => acc + Number(s.durationSec || 4), 0).toFixed(1)),
    [scenes]
  );

  const activeScene = scenes[activeSceneIdx] || null;

  // Load saved project if ?project=...
  useEffect(() => {
    if (!projectIdParam) return;
    fetch(`/api/projects/${encodeURIComponent(projectIdParam)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.project) {
          const p = data.project;
          setProjectId(p.id);
          setTitle(p.title);
          setScript(p.script);
          setFormat(p.format);
          setCaptionStyle(p.captionStyle);
          setCaptionMode(p.captionScriptMode);
          setExportQuality(p.exportQuality);
          setScenes(p.scenes || []);
        }
      })
      .catch(() => {});
  }, [projectIdParam]);

  const handleGenerateScenes = async () => {
    if (!script.trim()) {
      setErrorMsg("Please enter a script or record your voice first.");
      return;
    }
    if (!user || (access && !access.isPro)) {
      setPayOpen(true);
      setErrorMsg("An active Pro plan is required to generate videos.");
      return;
    }
    setErrorMsg(null);
    setIsSplitting(true);
    try {
      const res = await fetch("/api/video/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: script, format }),
      });
      const data = await res.json();
      if (res.status === 402 || data.code === "PRO_REQUIRED") {
        setPayOpen(true);
        throw new Error(data.error || "Active Pro plan required.");
      }
      if (!res.ok) throw new Error(data.error || "Failed to generate video scenes.");
      setActiveJobId(data.jobId || null);
      setActiveJobStatus(data.status || "ready");
      if (Array.isArray(data.scenes) && data.scenes.length > 0) {
        setScenes(data.scenes);
        setActiveSceneIdx(0);
      }
      await fetchMyJobs();
      await refreshAuth();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Scene generation failed.");
    } finally {
      setIsSplitting(false);
    }
  };

  const handleStudioVideoUpload = (file?: File | null) => {
    if (!file) return;
    setErrorMsg(null);
    if (!file.name.toLowerCase().endsWith(".mp4") && file.type !== "video/mp4") {
      setErrorMsg("Only MP4 video files (.mp4) up to 500MB are allowed.");
      return;
    }
    if (file.size > 500 * 1024 * 1024) {
      setErrorMsg("Video exceeds maximum allowed size of 500MB.");
      return;
    }
    const url = URL.createObjectURL(file);
    const clip: StockClip = {
      id: `upload_${Date.now()}`,
      source: "upload",
      mediaType: "video",
      title: file.name,
      thumbnailUrl: "",
      videoUrl: url,
      durationSec: 6,
      width: 1080,
      height: 1920,
      license: "User Uploaded Media",
      credit: `Uploaded (${file.name})`,
    };
    setAttachedVideoName(file.name);
    setRenderedUrl(url);
    if (scenes.length === 0) {
      setScenes([
        {
          id: `scn_${Date.now()}`,
          index: 0,
          text: script.slice(0, 120) || file.name,
          durationSec: 6,
          keywords: ["uploaded video"],
          isHook: true,
          transition: "cut",
          selectedClip: clip,
          options: [clip],
        },
      ]);
      setActiveSceneIdx(0);
    } else {
      setScenes((prev) =>
        prev.map((s, idx) =>
          idx === activeSceneIdx
            ? { ...s, options: [clip, ...s.options], selectedClip: clip }
            : s
        )
      );
    }
    setSaveMsg(`Attached ${file.name} to current project.`);
    setTimeout(() => setSaveMsg(null), 3000);
  };

  const toggleVoiceRecord = async () => {
    if (isRecording) {
      mediaRecRef.current?.stop();
      speechRecRef.current?.stop();
      setIsRecording(false);
      return;
    }

    setErrorMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: "audio/webm" });
        setVoiceoverBlob(blob);
        stream.getTracks().forEach((t) => t.stop());
      };
      recorder.start();
      mediaRecRef.current = recorder;

      // Web Speech API (Chrome) for live speech-to-text
      const Win = window as unknown as {
        SpeechRecognition?: new () => {
          continuous: boolean;
          interimResults: boolean;
          lang: string;
          onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
          start: () => void;
          stop: () => void;
        };
        webkitSpeechRecognition?: new () => {
          continuous: boolean;
          interimResults: boolean;
          lang: string;
          onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
          start: () => void;
          stop: () => void;
        };
      };
      const SpeechRec = Win.SpeechRecognition || Win.webkitSpeechRecognition;
      if (SpeechRec) {
        const rec = new SpeechRec();
        rec.continuous = true;
        rec.interimResults = false;
        rec.lang = language === "Hinglish" ? "en-IN" : "en-US";
        rec.onresult = (ev) => {
          let added = "";
          for (let i = 0; i < ev.results.length; i++) {
            added += `${ev.results[i][0].transcript} `;
          }
          if (added.trim()) setScript(added.trim());
        };
        rec.start();
        speechRecRef.current = rec;
      }

      setIsRecording(true);
    } catch {
      setErrorMsg("Microphone permission denied. Please allow mic access or type your script.");
    }
  };

  const handleSceneSearch = async (sceneId: string, query: string) => {
    if (!query.trim()) return;
    setSearchingSceneId(sceneId);
    try {
      const res = await fetch(
        `/api/clips/search?q=${encodeURIComponent(query)}&format=${encodeURIComponent(format)}`
      );
      const data = await res.json();
      const clips = (data.clips || []) as StockClip[];
      setScenes((prev) =>
        prev.map((s) =>
          s.id === sceneId
            ? {
                ...s,
                customQuery: query,
                options: clips,
                selectedClip: clips[0] || s.selectedClip,
              }
            : s
        )
      );
    } finally {
      setSearchingSceneId(null);
    }
  };

  const handleHideClip = async (sceneId: string, clip: StockClip) => {
    setScenes((prev) =>
      prev.map((s) => {
        if (s.id !== sceneId) return s;
        const remaining = s.options.filter((o) => o.id !== clip.id);
        return {
          ...s,
          options: remaining,
          selectedClip:
            s.selectedClip?.id === clip.id ? remaining[0] || null : s.selectedClip,
        };
      })
    );
    await fetch("/api/clips/hide", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ clipId: clip.id, source: clip.source }),
    }).catch(() => {});
  };

  const handleReportClip = async (sceneId: string, clip: StockClip) => {
    await handleHideClip(sceneId, clip);
    await fetch("/api/clips/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clipId: clip.id,
        source: clip.source,
        title: clip.title,
        reason: "User reported clip from Studio",
      }),
    }).catch(() => {});
    setSaveMsg("Clip reported & hidden.");
    setTimeout(() => setSaveMsg(null), 2500);
  };

  const handleCustomMediaUpload = (sceneId: string, file?: File | null) => {
    if (!file) return;
    const isImg = file.type.startsWith("image/");
    const url = URL.createObjectURL(file);
    const customClip: StockClip = {
      id: `upload_${Date.now()}`,
      source: "upload",
      mediaType: isImg ? "image" : "video",
      title: file.name,
      thumbnailUrl: url,
      videoUrl: url,
      durationSec: 5,
      width: 1080,
      height: 1920,
      license: "User Uploaded Media",
      credit: `Uploaded by creator (${file.name})`,
    };
    setScenes((prev) =>
      prev.map((s) =>
        s.id === sceneId
          ? { ...s, options: [customClip, ...s.options], selectedClip: customClip }
          : s
      )
    );
  };

  const moveScene = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= scenes.length) return;
    const next = [...scenes];
    [next[idx], next[target]] = [next[target], next[idx]];
    setScenes(next.map((s, i) => ({ ...s, index: i, isHook: i === 0 })));
    setActiveSceneIdx(target);
  };

  const splitSceneAt = (idx: number) => {
    const s = scenes[idx];
    const words = s.text.split(/\s+/).filter(Boolean);
    if (words.length < 4) return;
    const mid = Math.ceil(words.length / 2);
    const halfDur = Math.max(2, Number((s.durationSec / 2).toFixed(1)));
    const first: SceneItem = {
      ...s,
      text: words.slice(0, mid).join(" "),
      durationSec: halfDur,
    };
    const second: SceneItem = {
      ...s,
      id: `scn_${Date.now()}`,
      text: words.slice(mid).join(" "),
      durationSec: halfDur,
      isHook: false,
    };
    const next = [...scenes.slice(0, idx), first, second, ...scenes.slice(idx + 1)];
    setScenes(next.map((item, i) => ({ ...item, index: i, isHook: i === 0 })));
  };

  const mergeSceneWithNext = (idx: number) => {
    if (idx >= scenes.length - 1) return;
    const cur = scenes[idx];
    const nxt = scenes[idx + 1];
    const merged: SceneItem = {
      ...cur,
      text: `${cur.text} ${nxt.text}`.trim(),
      durationSec: Math.min(8, Number((cur.durationSec + nxt.durationSec).toFixed(1))),
    };
    const next = [...scenes.slice(0, idx), merged, ...scenes.slice(idx + 2)];
    setScenes(next.map((item, i) => ({ ...item, index: i, isHook: i === 0 })));
  };

  const deleteScene = (idx: number) => {
    if (scenes.length <= 1) return;
    const next = scenes.filter((_, i) => i !== idx);
    setScenes(next.map((item, i) => ({ ...item, index: i, isHook: i === 0 })));
    setActiveSceneIdx(Math.max(0, idx - 1));
  };

  const handleSaveProject = async () => {
    if (!user) {
      setErrorMsg("Please sign in to save your project.");
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: projectId || undefined,
          title,
          script,
          format,
          template: "Reel",
          captionStyle,
          captionScriptMode: captionMode,
          exportQuality,
          bgMusicId: "none",
          scenes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed.");
      setProjectId(data.id);
      setSaveMsg("Project saved!");
      setTimeout(() => setSaveMsg(null), 2500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSpeakPreview = () => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(script);
    utter.lang = language === "Hinglish" ? "en-IN" : "en-US";
    utter.rate = 1.05;
    window.speechSynthesis.speak(utter);
  };

  const handleRenderMp4 = async () => {
    setErrorMsg(null);
    if (scenes.length === 0) {
      setErrorMsg("Please generate scenes first.");
      return;
    }
    if (totalDuration > publicSettings.maxDurationSec + 5) {
      setErrorMsg(`Keep total duration within ${publicSettings.maxDurationSec}s.`);
      return;
    }
    if (access && !access.canExport) {
      setErrorMsg(access.reason || "Daily free limit reached.");
      return;
    }

    const effectiveQuality: ExportQuality =
      exportQuality === "1080p" && access && !access.isPro ? "720p" : exportQuality;

    setIsRendering(true);
    setRenderPct(2);
    setRenderMsg("Checking export quota...");
    try {
      const quotaRes = await fetch("/api/projects/export", { method: "POST" });
      if (!quotaRes.ok) {
        const qData = await quotaRes.json();
        throw new Error(qData.error || "Export limit reached.");
      }

      const blob = await renderProjectToMp4({
        scenes,
        format,
        quality: effectiveQuality,
        captionStyle,
        captionScriptMode: captionMode,
        watermark: access ? access.watermark : true,
        voiceoverBlob,
        onProgress: (pct, msg) => {
          setRenderPct(pct);
          setRenderMsg(msg);
        },
      });

      if (renderedUrl) URL.revokeObjectURL(renderedUrl);
      setRenderedUrl(URL.createObjectURL(blob));
      await refreshAuth();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "MP4 render failed.");
    } finally {
      setIsRendering(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#060607] text-zinc-400">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#050506] text-[#F5F5F2]">
        <Navbar />
        <main className="mx-auto flex max-w-md flex-col items-center justify-center px-4 py-24 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FF5A1F]/40 bg-[#FF5A1F]/15 text-[#FF5A1F]">
            <Film className="h-6 w-6" />
          </div>
          <h1 className="mt-5 text-2xl font-bold text-white">
            Sign Up to Access Honyme AI Studio
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-zinc-400">
            Create an account or sign in to open the video generator studio and direct your scenes.
          </p>
          <div className="mt-6 flex items-center gap-3">
            <Link
              href="/signup"
              className="rounded-full bg-[#FF5A1F] px-6 py-3 text-xs font-extrabold uppercase tracking-wider text-black hover:bg-orange-400"
            >
              Get Started
            </Link>
            <Link
              href="/login"
              className="rounded-full border border-white/15 bg-white/[0.04] px-6 py-3 text-xs font-bold uppercase tracking-wider text-white hover:bg-white/[0.08]"
            >
              Sign In
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#060607] text-[#F5F5F2]">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Top bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-xl border border-white/10 bg-[#0D0D10] px-3 py-2 text-sm font-bold text-white focus:border-[#FF5A1F] focus:outline-none"
            />
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 font-mono text-[11px] text-zinc-300">
              {scenes.length} scenes • {totalDuration}s / {publicSettings.maxDurationSec}s
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {saveMsg && (
              <span className="text-xs font-semibold text-emerald-400">{saveMsg}</span>
            )}
            <button
              type="button"
              onClick={handleSaveProject}
              disabled={isSaving || scenes.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/[0.1] disabled:opacity-40"
            >
              {isSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>Save Project</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* LEFT: Script / Voice Input + Settings */}
          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white">1. Script or Voice Input</h2>
                <div className="flex items-center gap-2">
                  <div className="flex rounded-lg border border-white/10 bg-[#060607] p-0.5 text-[11px]">
                    {(["Hinglish", "English"] as const).map((l) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => setLanguage(l)}
                        className={`rounded-md px-2 py-1 font-semibold ${
                          language === l ? "bg-[#FF5A1F] text-black" : "text-zinc-400"
                        }`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleSpeakPreview}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 hover:text-white"
                    title="Voice Preview"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleVoiceRecord}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                      isRecording
                        ? "bg-rose-500 text-white animate-pulse"
                        : "border border-[#FF5A1F]/40 bg-[#FF5A1F]/15 text-[#FF5A1F]"
                    }`}
                  >
                    {isRecording ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                    <span>{isRecording ? "Stop Mic" : "Record Voice"}</span>
                  </button>
                </div>
              </div>

              <textarea
                rows={6}
                value={script}
                onChange={(e) => setScript(e.target.value)}
                placeholder="Type or paste your narrative script here..."
                className="mt-3 w-full rounded-xl border border-white/10 bg-[#060607] p-3 text-xs leading-relaxed text-white placeholder:text-zinc-500 focus:border-[#FF5A1F] focus:outline-none"
              />
              {voiceoverBlob && (
                <p className="mt-1.5 text-[11px] text-emerald-400">
                  ✓ Voiceover recorded ({Math.round(voiceoverBlob.size / 1024)} KB) — synced automatically on export.
                </p>
              )}

              {/* Upload Video (MP4 only, max 500MB) */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#060607] px-3 py-2">
                <span className="text-[11px] text-zinc-400">
                  {attachedVideoName
                    ? `Attached: ${attachedVideoName}`
                    : "Upload Video (MP4 only, max 500MB)"}
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#FF5A1F]/40 bg-[#FF5A1F]/15 px-3 py-1 text-[11px] font-bold text-[#FF5A1F] hover:bg-[#FF5A1F]/25">
                  <Upload className="h-3 w-3" />
                  <span>Upload Video</span>
                  <input
                    type="file"
                    accept=".mp4,video/mp4"
                    className="hidden"
                    onChange={(e) => {
                      handleStudioVideoUpload(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>

              <div className="mt-4">
                <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  2. Video Format
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {FORMATS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFormat(f.id)}
                      className={`rounded-xl border p-2 text-center ${
                        format === f.id
                          ? "border-[#FF5A1F] bg-[#FF5A1F]/15 text-white"
                          : "border-white/10 bg-[#060607] text-zinc-400"
                      }`}
                    >
                      <div className="font-mono text-xs font-bold">{f.label}</div>
                      <div className="text-[10px] text-zinc-400">{f.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleGenerateScenes}
                disabled={isSplitting}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5A1F] py-3 text-xs font-extrabold text-black transition hover:bg-orange-400 disabled:opacity-50"
              >
                {isSplitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Layers className="h-4 w-4" />
                )}
                <span>
                  {isSplitting
                    ? "Generating Scenes (2–5 min queue)..."
                    : access?.isPro
                      ? "Generate Video Scenes"
                      : "Upgrade to Pro to Generate"}
                </span>
              </button>
              {!access?.isPro && (
                <p className="mt-2 text-center text-[11px] text-amber-300">
                  Paid Pro plan required to submit prompts and generate videos.
                </p>
              )}
            </div>

            {/* Caption Style & Export Controls */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">3. Captions &amp; Export</h3>
                <button
                  type="button"
                  onClick={() => setCaptionMode(captionMode === "roman" ? "devanagari" : "roman")}
                  className="rounded-lg border border-white/15 bg-white/[0.05] px-2.5 py-1 text-[11px] font-bold text-amber-300"
                >
                  {captionMode === "roman" ? "Latin Script" : "Devanagari Script"}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {CAPTION_STYLES.map((cs) => (
                  <button
                    key={cs.id}
                    type="button"
                    onClick={() => setCaptionStyle(cs.id)}
                    className={`rounded-xl border py-2 text-xs font-semibold ${
                      captionStyle === cs.id
                        ? "border-[#FF5A1F] bg-[#FF5A1F]/15 text-white"
                        : "border-white/10 bg-[#060607] text-zinc-400"
                    }`}
                  >
                    {cs.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(["720p", "1080p"] as const).map((q) => {
                  const locked = q === "1080p" && access && !access.isPro;
                  return (
                    <button
                      key={q}
                      type="button"
                      onClick={() => {
                        if (locked) {
                          setPayOpen(true);
                          return;
                        }
                        setExportQuality(q);
                      }}
                      className={`rounded-xl border py-2 text-xs font-bold ${
                        exportQuality === q
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                          : "border-white/10 bg-[#060607] text-zinc-400"
                      } ${locked ? "opacity-75 hover:border-[#FF5A1F]" : ""}`}
                    >
                      {q} {locked ? "(Pro)" : q === "720p" ? "(Free)" : "(No Watermark)"}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleRenderMp4}
                disabled={isRendering || scenes.length === 0}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3 text-xs font-extrabold text-black hover:bg-zinc-200 disabled:opacity-40"
              >
                {isRendering ? <Loader2 className="h-4 w-4 animate-spin" /> : <Film className="h-4 w-4" />}
                <span>
                  {isRendering ? `Rendering MP4 (${renderPct}%)...` : "Render & Download MP4"}
                </span>
              </button>

              {isRendering && (
                <div className="space-y-1.5">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full bg-[#FF5A1F] transition-all"
                      style={{ width: `${renderPct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-zinc-400">{renderMsg}</p>
                </div>
              )}

              {renderedUrl && (
                <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                  <video src={renderedUrl} controls className="max-h-72 w-full rounded-lg bg-black" />
                  <a
                    href={renderedUrl}
                    download={`${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.mp4`}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500 py-2.5 text-xs font-bold text-black hover:bg-emerald-400"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download MP4</span>
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Scene Timeline + Multi-Source Clip Switcher */}
          <div className="space-y-5 lg:col-span-7">
            {(isSplitting ||
              (activeJobId &&
                activeJobStatus &&
                activeJobStatus !== "ready" &&
                activeJobStatus !== "failed")) && (
              <div className="rounded-2xl border border-[#FF5A1F]/40 bg-[#FF5A1F]/10 p-5">
                <div className="flex items-center gap-3">
                  <Loader2 className="h-5 w-5 animate-spin text-[#FF5A1F]" />
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      Generating your video — please wait 30–50 seconds
                    </h3>
                    <p className="text-xs text-zinc-300">
                      Status: <span className="font-mono uppercase">{activeJobStatus || "processing"}</span> — your video will appear here automatically without refreshing.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {myJobs.length > 0 && (
              <div className="rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Your Generated Videos ({myJobs.length})
                  </h3>
                  <span className="font-mono text-[10px] text-zinc-500">Auto-updating</span>
                </div>
                <div className="space-y-3">
                  {myJobs.slice(0, 4).map((job) => (
                    <div
                      key={job.jobId}
                      className="rounded-xl border border-white/[0.08] bg-[#060607] p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="truncate text-xs font-semibold text-white max-w-sm">
                          {job.prompt}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                            job.status === "ready"
                              ? "bg-emerald-500/20 text-emerald-300"
                              : job.status === "failed"
                                ? "bg-rose-500/20 text-rose-300"
                                : "bg-amber-500/20 text-amber-300"
                          }`}
                        >
                          {job.status === "ready" ? "READY" : "PLEASE WAIT 30-50s"}
                        </span>
                      </div>
                      {job.status === "ready" && job.videoUrl && job.videoUrl.includes("/file") && (
                        <div className="mt-3 space-y-2">
                          <video
                            src={job.videoUrl}
                            controls
                            className="max-h-60 w-full rounded-lg bg-black"
                          />
                          <a
                            href={`${job.videoUrl}?download=1`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-black hover:bg-emerald-400"
                          >
                            <Download className="h-3.5 w-3.5" />
                            <span>Download MP4</span>
                          </a>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {scenes.length === 0 ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#0D0D10] p-8 text-center">
                <Film className="h-10 w-10 text-[#FF5A1F]" />
                <h3 className="mt-4 text-base font-bold text-white">
                  Enter your script and click &ldquo;Generate Video Scenes&rdquo;
                </h3>
                <p className="mt-2 max-w-md text-xs text-zinc-400">
                  Honyme AI automatically breaks your narrative into timed visual scenes with synchronized motion captions.
                </p>
              </div>
            ) : (
              <>
                {/* Active Scene Preview */}
                {activeScene && (
                  <div className="rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-[#FF5A1F] px-2 py-0.5 font-mono text-[11px] font-extrabold text-black">
                          Scene {activeScene.index + 1}
                        </span>
                        {activeScene.isHook && (
                          <span className="rounded-md border border-amber-400/40 bg-amber-400/15 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                            0–3s HOOK SCENE
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <label className="text-[11px] text-zinc-400">Duration:</label>
                        <input
                          type="number"
                          min={2}
                          max={8}
                          step={0.5}
                          value={activeScene.durationSec}
                          onChange={(e) => {
                            const v = Math.max(2, Math.min(8, Number(e.target.value) || 4));
                            setScenes((prev) =>
                              prev.map((s) => (s.id === activeScene.id ? { ...s, durationSec: v } : s))
                            );
                          }}
                          className="w-16 rounded-lg border border-white/10 bg-[#060607] px-2 py-1 text-xs font-bold text-white"
                        />
                        <select
                          value={activeScene.transition}
                          onChange={(e) =>
                            setScenes((prev) =>
                              prev.map((s) =>
                                s.id === activeScene.id
                                  ? { ...s, transition: e.target.value as TransitionKind }
                                  : s
                              )
                            )
                          }
                          className="rounded-lg border border-white/10 bg-[#060607] px-2 py-1 text-xs text-zinc-200"
                        >
                          <option value="cut">Cut</option>
                          <option value="fade">Fade</option>
                          <option value="slide">Slide</option>
                        </select>
                      </div>
                    </div>

                    {/* Visual Stage */}
                    <div className="relative mt-4 flex items-center justify-center overflow-hidden rounded-xl bg-black aspect-video">
                      {activeScene.selectedClip ? (
                        activeScene.selectedClip.mediaType === "image" ? (
                          <img
                            src={activeScene.selectedClip.videoUrl}
                            alt={activeScene.selectedClip.title}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <video
                            key={activeScene.selectedClip.videoUrl}
                            src={activeScene.selectedClip.videoUrl}
                            controls
                            autoPlay
                            muted
                            loop
                            className="h-full w-full object-contain"
                          />
                        )
                      ) : (
                        <div className="text-xs text-zinc-500">
                          No clip selected yet — search keyword below or upload your own clip.
                        </div>
                      )}
                      <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-lg bg-black/75 px-3 py-1.5 text-center text-xs font-extrabold text-white shadow">
                        {formatCaptionText(activeScene.text, captionMode)}
                      </div>
                    </div>

                    {/* Custom Search & Upload Own Clip */}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <div className="flex flex-1 items-center gap-1.5 rounded-xl border border-white/10 bg-[#060607] px-3 py-1.5">
                        <Search className="h-3.5 w-3.5 text-zinc-400" />
                        <input
                          type="text"
                          defaultValue={activeScene.customQuery || activeScene.keywords[0] || ""}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              handleSceneSearch(activeScene.id, (e.target as HTMLInputElement).value);
                            }
                          }}
                          placeholder="Search custom visual keyword (Press Enter)..."
                          className="w-full bg-transparent text-xs text-white focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleSceneSearch(
                            activeScene.id,
                            activeScene.customQuery || activeScene.keywords[0] || "nature"
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/[0.12]"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${
                            searchingSceneId === activeScene.id ? "animate-spin" : ""
                          }`}
                        />
                        <span>Refresh</span>
                      </button>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#FF5A1F]/40 bg-[#FF5A1F]/15 px-3 py-1.5 text-xs font-bold text-[#FF5A1F] hover:bg-[#FF5A1F]/25">
                        <Upload className="h-3.5 w-3.5" />
                        <span>Upload Media</span>
                        <input
                          type="file"
                          accept="video/*,image/*"
                          className="hidden"
                          onChange={(e) => handleCustomMediaUpload(activeScene.id, e.target.files?.[0])}
                        />
                      </label>
                    </div>

                    {/* Clip Options (3-6 choices) */}
                    <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                      {activeScene.options.map((clip) => {
                        const selected = activeScene.selectedClip?.id === clip.id;
                        return (
                          <div
                            key={clip.id}
                            className={`group relative overflow-hidden rounded-xl border transition ${
                              selected
                                ? "border-[#FF5A1F] ring-1 ring-[#FF5A1F]"
                                : "border-white/10 hover:border-white/30"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                setScenes((prev) =>
                                  prev.map((s) =>
                                    s.id === activeScene.id ? { ...s, selectedClip: clip } : s
                                  )
                                )
                              }
                              className="block w-full text-left"
                            >
                              <div className="relative h-24 w-full bg-zinc-900">
                                {clip.thumbnailUrl ? (
                                  <img
                                    src={clip.thumbnailUrl}
                                    alt={clip.title}
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full items-center justify-center text-[10px] text-zinc-500">
                                    Clip
                                  </div>
                                )}
                                <span className="absolute left-1.5 top-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-white">
                                  {clip.mediaType === "image" ? "MOTION" : `${clip.durationSec}s HD`}
                                </span>
                                {selected && (
                                  <span className="absolute right-1.5 top-1.5 rounded-full bg-[#FF5A1F] p-0.5 text-black">
                                    <Check className="h-3 w-3" />
                                  </span>
                                )}
                              </div>
                            </button>
                            <div className="flex items-center justify-between bg-[#09090B] px-2 py-1 text-[10px] text-zinc-400">
                              <span className="truncate">{clip.title}</span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleHideClip(activeScene.id, clip)}
                                  title="Hide this clip"
                                  className="hover:text-white"
                                >
                                  <EyeOff className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReportClip(activeScene.id, clip)}
                                  title="Report inappropriate clip"
                                  className="hover:text-rose-400"
                                >
                                  <Flag className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Scene List & Reorder / Split / Merge */}
                <div className="rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                      Scene Editor ({scenes.length} Scenes)
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        setScenes((prev) => [
                          ...prev,
                          {
                            id: `scn_${Date.now()}`,
                            index: prev.length,
                            text: "New scene caption",
                            durationSec: 4,
                            keywords: ["abstract background"],
                            isHook: false,
                            transition: "fade",
                            selectedClip: null,
                            options: [],
                          },
                        ])
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 hover:text-white"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add Scene</span>
                    </button>
                  </div>

                  <div className="space-y-2">
                    {scenes.map((s, idx) => (
                      <div
                        key={s.id}
                        onClick={() => setActiveSceneIdx(idx)}
                        className={`cursor-pointer rounded-xl border p-3 transition ${
                          idx === activeSceneIdx
                            ? "border-[#FF5A1F] bg-[#FF5A1F]/10"
                            : "border-white/[0.06] bg-[#060607] hover:border-white/20"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1">
                            <div className="mb-1 flex items-center gap-2 text-[10px] font-mono text-zinc-400">
                              <span className="font-bold text-white">#{idx + 1}</span>
                              <span>{s.durationSec}s</span>
                              {s.keywords[0] && <span>• {s.keywords[0]}</span>}
                            </div>
                            <input
                              type="text"
                              value={s.text}
                              onChange={(e) =>
                                setScenes((prev) =>
                                  prev.map((item) =>
                                    item.id === s.id ? { ...item, text: e.target.value } : item
                                  )
                                )
                              }
                              onClick={(e) => e.stopPropagation()}
                              className="w-full bg-transparent text-xs font-medium text-white focus:outline-none"
                            />
                          </div>

                          <div
                            className="flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => moveScene(idx, -1)}
                              title="Move Up"
                              className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveScene(idx, 1)}
                              title="Move Down"
                              className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => splitSceneAt(idx)}
                              title="Split Scene"
                              className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
                            >
                              <Scissors className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => mergeSceneWithNext(idx)}
                              title="Merge with Next"
                              className="rounded p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
                            >
                              <Merge className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteScene(idx)}
                              title="Delete Scene"
                              className="rounded p-1 text-zinc-400 hover:bg-rose-500/20 hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </>
            )}
          </div>
        </div>
      </main>
      <PaywallModal open={payOpen} onClose={() => setPayOpen(false)} />
    </div>
  );
}

export default function StudioPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#060607] text-xs text-zinc-400">
          Loading Honyme AI Studio...
        </div>
      }
    >
      <StudioInner />
    </Suspense>
  );
}

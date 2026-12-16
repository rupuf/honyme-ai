"use client";

import Link from "next/link";
import {
  ArrowRight,
  Captions,
  CheckCircle2,
  Download,
  Film,
  Layers,
  Mic,
  Sparkles,
  Zap,
} from "lucide-react";
import Navbar from "@/components/Navbar";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#060607] text-[#F5F5F2]">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#FF5A1F]/40 bg-[#FF5A1F]/10 px-4 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#FF5A1F]">
            <Sparkles className="h-3.5 w-3.5" />
            Honyme AI • Video Generator
          </span>

          <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
            Voice ya Script Daalo,{" "}
            <span className="bg-gradient-to-r from-[#FF5A1F] to-amber-400 bg-clip-text text-transparent">
              50 Second ka Video Taiyaar.
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
            Apna script type karein ya voice record karein. Honyme AI aapke script ke hisaab se
            matching video scenes, smooth motion, aur Hinglish ya देवनागरी captions lagakar
            seedha download-ready MP4 bana deta hai.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/studio"
              className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A1F] px-6 py-3.5 text-sm font-extrabold text-black shadow-lg shadow-[#FF5A1F]/25 transition hover:bg-orange-400"
            >
              <Film className="h-4 w-4" />
              <span>Open Video Studio</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-6 py-3.5 text-sm font-bold text-white hover:bg-white/[0.08]"
            >
              <span>Create Free Account (3 Videos/Day)</span>
            </Link>
          </div>
        </div>

        <div className="mt-20 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Mic,
              title: "Script ya Voice Input",
              desc: "Apna script paste karein ya mic se bolkar seedha video script taiyaar karein.",
            },
            {
              icon: Layers,
              title: "Script-Matched Scenes",
              desc: "Har line ke meaning ke hisaab se matching HD video clips auto-select hote hain, 1 tap me badal sakte ho.",
            },
            {
              icon: Captions,
              title: "Hinglish & देवनागरी Captions",
              desc: "Bold Pop, Karaoke Gold, Minimal Clean aur Neon Box caption styles + Hindi script toggle.",
            },
            {
              icon: Zap,
              title: "9:16, 1:1 & 16:9 Formats",
              desc: "Reels, Shorts, Square Feed ya YouTube ke liye exact aspect ratio me video banayein.",
            },
            {
              icon: CheckCircle2,
              title: "Apni Media Upload",
              desc: "Kisi bhi scene me apna khud ka video clip ya photo upload karke jod sakte hain.",
            },
            {
              icon: Download,
              title: "Instant MP4 Download",
              desc: "720p ya 1080p MP4 video export karein aur apne saved projects cloud me manage karein.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-6"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#FF5A1F]/30 bg-[#FF5A1F]/10 text-[#FF5A1F]">
                <item.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-sm font-bold text-white">{item.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">{item.desc}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

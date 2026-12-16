"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Film, Play, Sparkles } from "lucide-react";
import Navbar from "@/components/Navbar";

type DemoRatio = "9:16" | "1:1" | "16:9";

export default function HomePage() {
  const [demoRatio, setDemoRatio] = useState<DemoRatio>("16:9");

  return (
    <div className="min-h-screen bg-[#050506] text-[#F5F5F2] selection:bg-[#FF5A1F] selection:text-black">
      <Navbar />

      {/* Ambient Cinema Glow */}
      <div className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[620px] bg-[radial-gradient(ellipse_at_top,rgba(255,90,31,0.16),transparent_62%)]" />

      <main className="mx-auto max-w-7xl px-4 pb-24 pt-14 sm:px-6 sm:pt-20">
        {/* Hero */}
        <div className="mx-auto max-w-4xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 py-1.5 backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#FF5A1F] shadow-[0_0_10px_#FF5A1F]" />
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.22em] text-zinc-300">
              Honyme AI Cinema Engine
            </span>
          </div>

          <h1 className="mt-7 text-4xl font-extrabold tracking-tight text-white sm:text-7xl sm:leading-[1.03]">
            Direct Stories.{" "}
            <span className="font-serif font-normal italic text-[#FF5A1F]">
              Not Timelines.
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base">
            Turn any script or voice recording into a studio-grade motion film in seconds.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/studio"
              className="inline-flex items-center gap-2.5 rounded-full bg-[#FF5A1F] px-7 py-3.5 text-xs font-extrabold uppercase tracking-wider text-black shadow-[0_0_35px_rgba(255,90,31,0.4)] transition hover:scale-[1.02] hover:bg-orange-400"
            >
              <Play className="h-3.5 w-3.5 fill-black" />
              <span>Launch Studio</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.03] px-7 py-3.5 text-xs font-bold uppercase tracking-wider text-zinc-200 transition hover:bg-white/[0.08]"
            >
              <span>View Plans</span>
            </Link>
          </div>
        </div>

        {/* Interactive Higgsfield-style Motion Cinema Viewport */}
        <section className="mx-auto mt-14 max-w-5xl">
          <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#0A0A0D] p-3 shadow-[0_30px_120px_rgba(0,0,0,0.85)] sm:p-4">
            {/* Viewport Top HUD */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-2">
              <div className="flex items-center gap-2">
                <img
                  src="/honyme-logo.jpg"
                  alt="Honyme AI"
                  className="h-5 w-5 rounded-md object-cover"
                />
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-400">
                  LIVE MOTION PREVIEW
                </span>
              </div>

              <div className="flex items-center gap-1 rounded-full border border-white/10 bg-black/60 p-1">
                {(["16:9", "1:1", "9:16"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setDemoRatio(r)}
                    className={`rounded-full px-3 py-1 font-mono text-[10px] font-bold transition ${
                      demoRatio === r
                        ? "bg-[#FF5A1F] text-black"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            {/* Animated Cinema Stage */}
            <div className="relative flex min-h-[340px] items-center justify-center overflow-hidden rounded-2xl bg-[#050506] py-4 sm:min-h-[440px]">
              <div
                className={`relative overflow-hidden rounded-xl border border-white/15 bg-black shadow-2xl transition-all duration-500 ${
                  demoRatio === "9:16"
                    ? "aspect-[9/16] h-[380px] sm:h-[420px]"
                    : demoRatio === "1:1"
                      ? "aspect-square h-[340px] sm:h-[400px]"
                      : "aspect-video w-full max-w-4xl"
                }`}
              >
                <img
                  src={demoRatio === "9:16" ? "/showcase-1.jpg" : "/showcase-2.jpg"}
                  alt="Honyme AI Cinema Output"
                  className="animate-ken-burns h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/30" />

                {/* Floating Cinema Caption */}
                <div className="absolute bottom-6 left-1/2 w-[86%] -translate-x-1/2 text-center">
                  <div className="inline-block rounded-lg border border-white/15 bg-black/75 px-4 py-2 backdrop-blur-md">
                    <p className="text-xs font-extrabold tracking-wide text-white sm:text-sm">
                      &ldquo;Every great story begins in the shadows.&rdquo;
                    </p>
                  </div>
                </div>

                {/* Live Audio Waveform HUD */}
                <div className="absolute left-4 top-4 flex items-center gap-1.5 rounded-full border border-white/10 bg-black/60 px-3 py-1.5 backdrop-blur-md">
                  <div className="flex h-3 items-end gap-0.5">
                    {[0, 150, 300, 450, 200].map((delay, idx) => (
                      <span
                        key={idx}
                        style={{ animationDelay: `${delay}ms` }}
                        className="animate-wave-bar h-3 w-0.5 rounded-full bg-[#FF5A1F]"
                      />
                    ))}
                  </div>
                  <span className="font-mono text-[9px] font-bold uppercase tracking-widest text-zinc-200">
                    VOICE SYNC
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Minimal 3-Card Cinema Capabilities */}
        <section className="mx-auto mt-20 grid max-w-5xl gap-5 sm:grid-cols-3">
          {[
            {
              tag: "01 / SCRIPT & VOICE",
              title: "Instant Scene Direction",
              desc: "Paste your script or record live audio to compose timed visual scenes automatically.",
              icon: Sparkles,
            },
            {
              tag: "02 / ADAPTIVE FRAMING",
              title: "Multi-Format Cinema",
              desc: "Switch seamlessly between 9:16 vertical, 1:1 square, and 16:9 widescreen framing.",
              icon: Film,
            },
            {
              tag: "03 / STUDIO EXPORT",
              title: "Precision Captions & MP4",
              desc: "Styled kinetic captions and crisp HD rendering ready to publish anywhere.",
              icon: Play,
            },
          ].map((card) => (
            <div
              key={card.tag}
              className="group rounded-2xl border border-white/[0.08] bg-[#0A0A0D] p-6 transition hover:border-[#FF5A1F]/40"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold tracking-[0.18em] text-[#FF5A1F]">
                  {card.tag}
                </span>
                <card.icon className="h-4 w-4 text-zinc-500 transition group-hover:text-[#FF5A1F]" />
              </div>
              <h2 className="mt-4 text-base font-bold text-white">{card.title}</h2>
              <p className="mt-2 text-xs leading-relaxed text-zinc-400">{card.desc}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}

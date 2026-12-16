"use client";

import { useEffect, useState } from "react";
import { Flame, Timer } from "lucide-react";

const ONE_DAY_SEC = 24 * 3600; // Rolling 24-hour (1 day) sale window

export default function SaleCountdownBanner({ compact = false }: { compact?: boolean }) {
  const [secsLeft, setSecsLeft] = useState(ONE_DAY_SEC);

  useEffect(() => {
    const computeRemaining = () => {
      const epochSec = Math.floor(Date.now() / 1000);
      const rem = ONE_DAY_SEC - (epochSec % ONE_DAY_SEC);
      return rem > 0 ? rem : ONE_DAY_SEC;
    };
    setSecsLeft(computeRemaining());
    const id = window.setInterval(() => {
      setSecsLeft(computeRemaining());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const hrs = String(Math.floor(secsLeft / 3600)).padStart(2, "0");
  const mins = String(Math.floor((secsLeft % 3600) / 60)).padStart(2, "0");
  const secs = String(secsLeft % 60).padStart(2, "0");

  if (compact) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#FF5A1F]/40 bg-[#FF5A1F]/10 px-3 py-2">
        <div className="flex items-center gap-1.5">
          <Flame className="h-3.5 w-3.5 text-[#FF5A1F]" />
          <span className="text-[11px] font-bold text-white">
            Sale Ends Soon → Price becomes ₹1,599/mo
          </span>
        </div>
        <div className="flex items-center gap-1 font-mono text-xs font-extrabold text-amber-300">
          <Timer className="h-3.5 w-3.5 text-amber-400" />
          <span>
            {hrs}:{mins}:{secs}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto mt-6 flex max-w-2xl flex-wrap items-center justify-center gap-3 rounded-2xl border border-[#FF5A1F]/40 bg-gradient-to-r from-[#FF5A1F]/15 via-[#0A0A0D] to-amber-500/10 px-5 py-3.5 shadow-[0_0_40px_rgba(255,90,31,0.14)]">
      <div className="flex items-center gap-2">
        <Flame className="h-4 w-4 text-[#FF5A1F]" />
        <span className="rounded-md bg-[#FF5A1F] px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-wider text-black">
          1-DAY FLASH SALE
        </span>
        <span className="text-xs font-semibold text-zinc-200">
          Price rises to <strong className="text-white">₹1,599/mo</strong> after timer ends:
        </span>
      </div>
      <div className="flex items-center gap-1.5 font-mono text-sm font-extrabold text-amber-300">
        <span className="rounded-lg border border-amber-400/30 bg-black/60 px-2.5 py-1">
          {hrs}h
        </span>
        <span>:</span>
        <span className="rounded-lg border border-amber-400/30 bg-black/60 px-2.5 py-1">
          {mins}m
        </span>
        <span>:</span>
        <span className="rounded-lg border border-amber-400/30 bg-black/60 px-2.5 py-1">
          {secs}s
        </span>
      </div>
    </div>
  );
}

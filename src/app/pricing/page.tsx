"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Crown } from "lucide-react";
import Navbar from "@/components/Navbar";
import PaywallModal from "@/components/PaywallModal";
import { useAuth } from "@/components/AuthProvider";

export default function PricingPage() {
  const { user, publicSettings } = useAuth();
  const [payOpen, setPayOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#060607] text-[#F5F5F2]">
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <h1 className="text-3xl font-extrabold text-white sm:text-5xl">
            Simple Creator Pricing
          </h1>
          <p className="mt-3 text-sm text-zinc-400">
            Free me roz {publicSettings.dailyFreeLimit} videos banayein, ya Pro le kar unlimited 1080p exports unlock karein.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {/* Free */}
          <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-7">
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-400">
                FREE PLAN
              </span>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="font-mono text-4xl font-bold text-white">₹0</span>
                <span className="text-xs text-zinc-400">/ forever</span>
              </div>
              <ul className="mt-6 space-y-2.5 text-xs text-zinc-300">
                {[
                  `${publicSettings.dailyFreeLimit} Videos per day (${publicSettings.maxDurationSec}s max)`,
                  "720p HD MP4 Download",
                  "Hinglish & देवनागरी Captions",
                  "Includes subtle Honyme AI watermark",
                ].map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-emerald-400" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link
              href="/studio"
              className="mt-7 block w-full rounded-xl border border-white/15 bg-white/[0.05] py-3 text-center text-xs font-bold text-white hover:bg-white/[0.1]"
            >
              Start Free in Studio
            </Link>
          </div>

          {/* Pro */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#FF5A1F]/40 bg-[#0F0F13] p-7">
            <div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#FF5A1F]">
                <Crown className="h-3.5 w-3.5" />
                PRO PLAN
              </span>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-mono text-4xl font-bold text-white">
                  ₹{publicSettings.proPriceInr}
                </span>
                <span className="text-xs text-zinc-400">/ month</span>
              </div>
              <ul className="mt-6 space-y-2.5 text-xs text-zinc-200">
                {[
                  "Unlimited Daily Video Exports",
                  "1080p Full HD MP4 Export",
                  "No Watermark",
                  "Priority Scene & AI Script Processing",
                ].map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#FF5A1F]" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            {user ? (
              <button
                type="button"
                onClick={() => setPayOpen(true)}
                className="mt-7 w-full rounded-xl bg-[#FF5A1F] py-3 text-xs font-extrabold text-black hover:bg-orange-400"
              >
                Upgrade to Pro — ₹{publicSettings.proPriceInr}/mo
              </button>
            ) : (
              <Link
                href="/signup"
                className="mt-7 block w-full rounded-xl bg-[#FF5A1F] py-3 text-center text-xs font-extrabold text-black hover:bg-orange-400"
              >
                Sign Up &amp; Upgrade (₹{publicSettings.proPriceInr}/mo)
              </Link>
            )}
          </div>
        </div>
      </main>

      <PaywallModal open={payOpen} onClose={() => setPayOpen(false)} />
    </div>
  );
}

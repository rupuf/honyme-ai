"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Crown } from "lucide-react";
import Navbar from "@/components/Navbar";
import PaywallModal from "@/components/PaywallModal";
import SaleCountdownBanner from "@/components/SaleCountdownBanner";
import { useAuth } from "@/components/AuthProvider";

interface PlanItem {
  plan_id: string;
  name: string;
  price: number;
  videos_per_day: number;
  max_seconds: number;
}

export default function PricingPage() {
  const { user, publicSettings } = useAuth();
  const [payOpen, setPayOpen] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState("pro");
  const [plans, setPlans] = useState<PlanItem[]>([]);

  useEffect(() => {
    fetch("/api/plans", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.plans) && d.plans.length > 0) {
          setPlans(d.plans);
        }
      })
      .catch(() => {});
  }, []);

  const displayPlans: PlanItem[] =
    plans.filter((p) => p.price > 0).length > 0
      ? plans.filter((p) => p.price > 0)
      : [
          {
            plan_id: "pro",
            name: "Honyme Pro",
            price: publicSettings.proPriceInr,
            videos_per_day: 20,
            max_seconds: 50,
          },
        ];

  return (
    <div className="min-h-screen bg-[#050506] text-[#F5F5F2]">
      <Navbar />

      <main className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
        <div className="text-center">
          <h1 className="text-3xl font-extrabold text-white sm:text-5xl">
            Studio Plans
          </h1>
          <p className="mt-3 text-sm text-zinc-400">
            Select a plan to unlock prompt-to-cinema video generation and HD exports.
          </p>
          <SaleCountdownBanner />
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {displayPlans.map((pl) => {
            return (
              <div
                key={pl.plan_id}
                className="flex flex-col justify-between rounded-2xl border border-[#FF5A1F]/40 bg-[#0F0F13] p-7"
              >
                <div>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-widest text-[#FF5A1F]">
                    <Crown className="h-3.5 w-3.5" />
                    {pl.name}
                  </span>
                  <div className="mt-3 flex flex-wrap items-baseline gap-2">
                    <span className="font-mono text-4xl font-bold text-white">
                      ₹{pl.price}
                    </span>
                    {pl.price < 1599 && (
                      <span className="font-mono text-sm text-zinc-500 line-through">
                        ₹1,599
                      </span>
                    )}
                    <span className="text-xs text-zinc-400">/ month</span>
                  </div>
                  <ul className="mt-6 space-y-2.5 text-xs text-zinc-300">
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-[#FF5A1F]" />
                      <span>{pl.videos_per_day} Videos / day</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-[#FF5A1F]" />
                      <span>Up to {pl.max_seconds}s per video</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-[#FF5A1F]" />
                      <span>1080p Full HD • No Watermark</span>
                    </li>
                  </ul>
                </div>

                {user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPlanId(pl.plan_id);
                      setPayOpen(true);
                    }}
                    className="mt-7 w-full rounded-xl bg-[#FF5A1F] py-3 text-xs font-extrabold text-black hover:bg-orange-400"
                  >
                    Subscribe {pl.name} — ₹{pl.price}/mo
                  </button>
                ) : (
                  <Link
                    href="/signup"
                    className="mt-7 block w-full rounded-xl bg-[#FF5A1F] py-3 text-center text-xs font-extrabold text-black hover:bg-orange-400"
                  >
                    Sign Up &amp; Subscribe (₹{pl.price}/mo)
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      </main>

      <PaywallModal open={payOpen} onClose={() => setPayOpen(false)} planId={selectedPlanId} />
    </div>
  );
}

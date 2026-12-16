"use client";

import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import Navbar from "@/components/Navbar";
import { useAuth } from "@/components/AuthProvider";

export default function PrivacyPolicyPage() {
  const { publicSettings } = useAuth();

  return (
    <div className="min-h-screen bg-[#050506] text-[#F5F5F2]">
      <Navbar />

      <main className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <Link
          href="/signup"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-400 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Sign Up</span>
        </Link>

        <div className="mt-6 rounded-3xl border border-white/[0.08] bg-[#0A0A0D] p-7 sm:p-10">
          <div className="flex items-center gap-2.5 text-[#FF5A1F]">
            <ShieldCheck className="h-5 w-5" />
            <span className="font-mono text-[11px] font-bold uppercase tracking-widest">
              Privacy Policy &amp; Service Disclosure
            </span>
          </div>

          <h1 className="mt-3 text-2xl font-extrabold text-white sm:text-3xl">
            {publicSettings.siteName} Privacy Policy
          </h1>
          <p className="mt-2 text-xs text-zinc-400">
            Effective Date: December 2026
          </p>

          <div className="mt-8 space-y-6 text-xs leading-relaxed text-zinc-300 sm:text-sm">
            <section className="rounded-2xl border border-[#FF5A1F]/30 bg-[#FF5A1F]/10 p-5">
              <h2 className="text-sm font-bold text-white">
                1. How Our Video Engine Works (Important Disclosure)
              </h2>
              <p className="mt-2 text-zinc-200">
                {publicSettings.siteName} is an automated script-to-video editing and assembly
                platform — it is <strong>not</strong> a raw generative AI video model that
                synthesizes new video footage from scratch. Instead, when you provide a script or
                prompt, our system analyzes your text, finds and matches relevant licensed stock
                videos and motion media clips, synchronizes captions and transitions, and renders
                your final MP4 video.
              </p>
            </section>

            <section>
              <h2 className="text-sm font-bold text-white">2. Information We Collect</h2>
              <p className="mt-2 text-zinc-400">
                When you create an account, we store your name, email address, encrypted password
                hash, subscription status, and the video projects or prompts you save inside your
                account.
              </p>
            </section>

            <section>
              <h2 className="text-sm font-bold text-white">3. Payments &amp; Security</h2>
              <p className="mt-2 text-zinc-400">
                Subscription payments are processed securely through Razorpay. We do not store your
                card, UPI PIN, or banking credentials on our servers.
              </p>
            </section>

            <section>
              <h2 className="text-sm font-bold text-white">4. User Media &amp; Content</h2>
              <p className="mt-2 text-zinc-400">
                You remain responsible for the scripts, voiceovers, and custom media files you
                upload. Other users cannot view your private prompts, projects, or exported videos.
              </p>
            </section>

            <section>
              <h2 className="text-sm font-bold text-white">5. Support &amp; Contact</h2>
              <p className="mt-2 text-zinc-400">
                For any privacy or account questions, contact us at{" "}
                <span className="font-semibold text-white">
                  {publicSettings.supportEmail || "support@honyme.ai"}
                </span>
                {publicSettings.supportPhone ? ` or ${publicSettings.supportPhone}` : ""}.
              </p>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

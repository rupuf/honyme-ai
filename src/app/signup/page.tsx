"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, UserPlus } from "lucide-react";
import Navbar from "@/components/Navbar";
import { useAuth } from "@/components/AuthProvider";

export default function SignupPage() {
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agreedPrivacy, setAgreedPrivacy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!agreedPrivacy) {
      setErr("Please agree to the Privacy Policy before creating an account.");
      return;
    }
    setErr(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, agreedPrivacy }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Signup failed.");
      await refreshAuth();
      router.push("/studio");
    } catch (error) {
      setErr(error instanceof Error ? error.message : "Signup failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060607] text-[#F5F5F2]">
      <Navbar />
      <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-16">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-7">
          <h1 className="text-xl font-bold text-white">Create Honyme AI Account</h1>
          <p className="mt-1 text-xs text-zinc-400">
            Start directing cinema-grade videos directly from your script or voice.
          </p>

          {err && (
            <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {err}
            </div>
          )}

          <form onSubmit={onSubmit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-300">Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#060607] px-3.5 py-2.5 text-xs text-white focus:border-[#FF5A1F] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-300">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#060607] px-3.5 py-2.5 text-xs text-white focus:border-[#FF5A1F] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-300">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-[#060607] px-3.5 py-2.5 text-xs text-white focus:border-[#FF5A1F] focus:outline-none"
              />
            </div>
            <label className="flex items-start gap-2.5 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={agreedPrivacy}
                onChange={(e) => setAgreedPrivacy(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#060607] accent-[#FF5A1F]"
              />
              <span>
                I agree to the{" "}
                <Link
                  href="/privacy"
                  target="_blank"
                  className="font-semibold text-[#FF5A1F] underline hover:text-orange-400"
                >
                  Privacy Policy
                </Link>
              </span>
            </label>

            <button
              type="submit"
              disabled={busy || !agreedPrivacy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5A1F] py-3 text-xs font-extrabold text-black hover:bg-orange-400 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              <span>Create Account</span>
            </button>
          </form>

          <p className="mt-4 text-center text-xs text-zinc-400">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-[#FF5A1F] hover:underline">
              Sign In
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { History, LogOut, Sparkles, UserCheck } from "lucide-react";
import { useAuth } from "./AuthProvider";

export default function Navbar() {
  const pathname = usePathname();
  const { user, access, publicSettings, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#050506]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="relative h-9 w-9 overflow-hidden rounded-xl border border-white/15 bg-black shadow-[0_0_24px_rgba(255,90,31,0.25)] transition group-hover:border-[#FF5A1F]/60">
            <img
              src="/honyme-logo.jpg"
              alt="Honyme AI"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-extrabold tracking-wide text-white uppercase">
              {publicSettings.siteName}
            </span>
            <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-zinc-500">
              Cinema Studio
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1.5 sm:gap-3">
          {user && (
            <>
              <Link
                href="/studio"
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  pathname === "/studio"
                    ? "bg-[#FF5A1F] text-black shadow-[0_0_20px_rgba(255,90,31,0.4)]"
                    : "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Studio</span>
              </Link>

              <Link
                href="/history"
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  pathname === "/history"
                    ? "bg-white/15 text-white"
                    : "text-zinc-400 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                <History className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Projects</span>
              </Link>
            </>
          )}

          <Link
            href="/pricing"
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              pathname === "/pricing"
                ? "bg-white/15 text-white"
                : "text-zinc-400 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            <span>Pricing</span>
          </Link>

          {user ? (
            <div className="ml-1 flex items-center gap-2">
              {access && (
                <span className="hidden rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-zinc-300 md:inline-block">
                  {access.isPro
                    ? "PRO • 1080P"
                    : `${access.remainingToday}/${access.dailyLimit} LEFT`}
                </span>
              )}
              <span className="hidden items-center gap-1 text-xs font-medium text-zinc-300 sm:inline-flex">
                <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                {user.name.split(" ")[0]}
              </span>
              <button
                type="button"
                onClick={logout}
                className="rounded-full border border-white/10 p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="ml-1 flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-zinc-300 hover:text-white"
              >
                Sign In
              </Link>
              <Link
                href="/signup"
                className="rounded-full bg-white px-4 py-1.5 text-xs font-bold text-black transition hover:bg-zinc-200"
              >
                Get Started
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}

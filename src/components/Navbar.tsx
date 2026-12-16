"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Film, History, LogOut, Sparkles, UserCheck } from "lucide-react";
import { useAuth } from "./AuthProvider";

export default function Navbar() {
  const pathname = usePathname();
  const { user, access, publicSettings, logout } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#060607]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF5A1F] to-amber-500 text-black shadow-lg shadow-[#FF5A1F]/25">
            <Film className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-extrabold tracking-tight text-white">
              {publicSettings.siteName}
            </div>
            <div className="text-[10px] font-medium text-zinc-400">
              Script &amp; Voice → 50s Video
            </div>
          </div>
        </Link>

        <nav className="flex items-center gap-2 sm:gap-4">
          <Link
            href="/studio"
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              pathname === "/studio"
                ? "bg-[#FF5A1F] text-black"
                : "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Studio</span>
          </Link>

          <Link
            href="/history"
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              pathname === "/history"
                ? "bg-white/15 text-white"
                : "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Projects</span>
          </Link>

          <Link
            href="/pricing"
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              pathname === "/pricing"
                ? "bg-white/15 text-white"
                : "text-zinc-300 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            <span>Pricing</span>
          </Link>

          {user ? (
            <div className="flex items-center gap-2">
              {access && (
                <span className="hidden rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] text-zinc-300 md:inline-block">
                  {access.isPro
                    ? "PRO • 1080p"
                    : `Free ${access.remainingToday}/${access.dailyLimit} left`}
                </span>
              )}
              <span className="hidden items-center gap-1 text-xs font-medium text-zinc-300 sm:inline-flex">
                <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
                {user.name.split(" ")[0]}
              </span>
              <button
                type="button"
                onClick={logout}
                className="rounded-lg border border-white/10 p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-white"
                title="Log out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:text-white"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-black hover:bg-zinc-200"
              >
                Sign Up
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}

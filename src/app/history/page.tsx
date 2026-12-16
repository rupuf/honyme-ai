"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Film, Loader2, Trash2 } from "lucide-react";
import Navbar from "@/components/Navbar";
import { useAuth } from "@/components/AuthProvider";
import { HonymeProject } from "@/types/honyme";

export default function HistoryPage() {
  const { user, loading } = useAuth();
  const [projects, setProjects] = useState<HonymeProject[]>([]);
  const [busy, setBusy] = useState(true);

  const loadProjects = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/projects");
      if (res.ok) {
        const data = await res.json();
        setProjects(data.projects || []);
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!loading && user) {
      loadProjects();
    } else if (!loading) {
      setBusy(false);
    }
  }, [loading, user]);

  const deleteProject = async (id: string) => {
    await fetch(`/api/projects/${encodeURIComponent(id)}`, { method: "DELETE" });
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div className="min-h-screen bg-[#060607] text-[#F5F5F2]">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Saved Video Projects</h1>
            <p className="text-xs text-zinc-400">
              Pehle banaye gaye projects dubara Studio me khol kar edit ya export karein.
            </p>
          </div>
          <Link
            href="/studio"
            className="rounded-xl bg-[#FF5A1F] px-4 py-2 text-xs font-extrabold text-black hover:bg-orange-400"
          >
            + New Video
          </Link>
        </div>

        {busy ? (
          <div className="flex items-center justify-center py-20 text-zinc-400">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : !user ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-10 text-center">
            <p className="text-sm text-zinc-300">Saved projects dekhne ke liye login karein.</p>
            <Link
              href="/login"
              className="mt-4 inline-block rounded-xl bg-[#FF5A1F] px-5 py-2.5 text-xs font-extrabold text-black"
            >
              Login
            </Link>
          </div>
        ) : projects.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-10 text-center">
            <Film className="mx-auto h-8 w-8 text-zinc-500" />
            <p className="mt-3 text-sm text-zinc-300">Abhi tak koi project save nahi hai.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {projects.map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0D0D10] p-5"
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                    <span>
                      {p.format} • {p.template} • {p.totalDurationSec}s
                    </span>
                    <span>{new Date(p.updatedAt).toLocaleDateString()}</span>
                  </div>
                  <h2 className="mt-2 text-base font-bold text-white">{p.title}</h2>
                  <p className="mt-1 line-clamp-2 text-xs text-zinc-400">{p.script}</p>
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <Link
                    href={`/studio?project=${encodeURIComponent(p.id)}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white/[0.08] px-3 py-1.5 text-xs font-bold text-white hover:bg-white/[0.15]"
                  >
                    <span>Open in Studio</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => deleteProject(p.id)}
                    className="rounded-lg p-1.5 text-zinc-500 hover:bg-rose-500/15 hover:text-rose-400"
                    title="Delete project"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

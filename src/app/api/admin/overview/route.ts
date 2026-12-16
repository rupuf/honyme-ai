import { NextResponse } from "next/server";
import { DbUserRow, getSessionUser, toUserPublic } from "@/lib/auth";
import { dbAll, dbGet } from "@/lib/db";
import { getAllSettings } from "@/lib/settings";

export const runtime = "nodejs";

export async function GET() {
  const admin = await getSessionUser();
  if (!admin || admin.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const [users, projectsCountRow, cacheCountRow, reports, settings, workerSessions, userSessions, jobs, plans, qrPayments] =
    await Promise.all([
      dbAll<DbUserRow>("SELECT * FROM honyme_users ORDER BY created_at DESC LIMIT 100"),
      dbGet<{ cnt: string | number }>("SELECT COUNT(*) as cnt FROM honyme_projects"),
      dbGet<{ cnt: string | number }>("SELECT COUNT(*) as cnt FROM honyme_clip_cache"),
      dbAll<{
        id: string;
        user_id: string;
        clip_id: string;
        source: string;
        title: string;
        reason: string;
        created_at: string;
      }>("SELECT * FROM honyme_reported_clips ORDER BY created_at DESC LIMIT 50"),
      getAllSettings(),
      dbAll<{
        session_id: string;
        status: string;
        last_used: string;
        account_label: string;
      }>("SELECT * FROM honyme_worker_sessions ORDER BY session_id ASC"),
      dbAll<{
        user_id: string;
        session_id: string;
        plan_start: string;
        plan_end: string;
        active: boolean;
      }>("SELECT * FROM honyme_user_sessions ORDER BY plan_start DESC LIMIT 100"),
      dbAll<{
        job_id: string;
        user_id: string;
        user_email: string | null;
        session_id: string;
        prompt: string;
        format: string;
        status: string;
        video_source: string;
        video_url: string | null;
        created_at: string;
      }>(
        `SELECT j.job_id, j.user_id, u.email AS user_email, j.session_id, j.prompt, j.format, j.status, j.video_source, r.video_url, j.created_at
         FROM honyme_jobs j
         LEFT JOIN honyme_users u ON u.id = j.user_id
         LEFT JOIN honyme_renders r ON r.job_id = j.job_id
         ORDER BY j.created_at DESC
         LIMIT 50`
      ),
      dbAll<{
        plan_id: string;
        name: string;
        price: number;
        videos_per_day: number;
        max_seconds: number;
      }>("SELECT * FROM honyme_plans WHERE price > 0 ORDER BY price ASC"),
      dbAll<{
        id: string;
        user_id: string;
        user_email: string;
        plan_id: string;
        plan_name: string;
        amount_inr: number;
        utr_note: string;
        screenshot_data: string;
        status: string;
        created_at: string;
      }>("SELECT * FROM honyme_qr_payments ORDER BY created_at DESC LIMIT 50"),
    ]);

  const publicUsers = users.map(toUserPublic);
  const totalExports = publicUsers.reduce((acc, u) => acc + u.totalVideos, 0);

  return NextResponse.json({
    kpis: {
      totalUsers: publicUsers.length,
      proUsers: publicUsers.filter((u) => u.plan === "pro").length,
      totalProjects: Number(projectsCountRow?.cnt || 0),
      totalExports,
      cachedKeywords: Number(cacheCountRow?.cnt || 0),
      reportedClips: reports.length,
      activeJobs: jobs.filter((j) => ["queued", "writing_html", "rendering"].includes(j.status)).length,
    },
    users: publicUsers,
    reports,
    workerSessions,
    userSessions,
    jobs,
    plans,
    qrPayments,
    settings,
  });
}

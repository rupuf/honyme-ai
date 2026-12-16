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

  const [users, projectsCountRow, cacheCountRow, reports, settings] = await Promise.all([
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
    },
    users: publicUsers,
    reports,
    settings,
  });
}

import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { dbAll, dbGet } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const { jobId } = await context.params;
  const job = await dbGet<{
    job_id: string;
    user_id: string;
    status: string;
  }>("SELECT job_id, user_id, status FROM honyme_jobs WHERE job_id = ?", jobId);

  if (!job) {
    return NextResponse.json({ error: "Video not found." }, { status: 404 });
  }

  const isAdmin = user.role === "admin";
  const isOwnerPro = job.user_id === user.id && user.plan === "pro";

  if (!isAdmin && !isOwnerPro) {
    return NextResponse.json(
      { error: "Access denied. Active Pro plan & ownership required." },
      { status: 403 }
    );
  }

  const chunks = await dbAll<{ data: Buffer }>(
    "SELECT data FROM honyme_render_chunks WHERE job_id = ? ORDER BY chunk_index ASC",
    jobId
  );

  if (chunks.length === 0) {
    return NextResponse.json({ error: "Video file not uploaded yet." }, { status: 404 });
  }

  const fullBuffer = Buffer.concat(chunks.map((c) => c.data));
  const { searchParams } = new URL(req.url);
  const isDownload = searchParams.get("download") === "1";

  return new NextResponse(fullBuffer, {
    status: 200,
    headers: {
      "Content-Type": "video/mp4",
      "Content-Length": String(fullBuffer.byteLength),
      "Content-Disposition": isDownload
        ? `attachment; filename="honyme-video-${jobId}.mp4"`
        : `inline; filename="honyme-video-${jobId}.mp4"`,
      "Cache-Control": "private, max-age=300",
    },
  });
}

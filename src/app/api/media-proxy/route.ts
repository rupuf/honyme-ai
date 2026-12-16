import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ALLOWED_HOST_SUFFIXES = [
  "pixabay.com",
  "vimeocdn.com",
  "coverr.co",
  "pexels.com",
  "images-assets.nasa.gov",
  "nasa.gov",
  "wikimedia.org",
  "archive.org",
  "soundhelix.com",
];

function isAllowedHost(hostname: string): boolean {
  const low = hostname.toLowerCase();
  return ALLOWED_HOST_SUFFIXES.some((s) => low === s || low.endsWith(`.${s}`));
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const target = (searchParams.get("url") || "").trim();
  if (!target) {
    return NextResponse.json({ error: "Missing url." }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(target);
  } catch {
    return NextResponse.json({ error: "Invalid url." }, { status: 400 });
  }

  if (parsed.protocol !== "https:" || !isAllowedHost(parsed.hostname)) {
    return NextResponse.json({ error: "Host not allowed." }, { status: 403 });
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: {
        "User-Agent": "HonymeAI-MediaProxy/1.0",
      },
      signal: AbortSignal.timeout(25000),
    });

    if (!upstream.ok || !upstream.body) {
      return NextResponse.json(
        { error: `Upstream returned ${upstream.status}` },
        { status: upstream.status || 502 }
      );
    }

    const contentType = upstream.headers.get("content-type") || "application/octet-stream";
    return new NextResponse(upstream.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=3600",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Media proxy error." },
      { status: 502 }
    );
  }
}

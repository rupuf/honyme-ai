import { AspectFormat, StockClip } from "@/types/honyme";
import { dbAll, dbGet, dbRun } from "./db";
import { AdminSettings } from "@/types/honyme";

function normalizeQuery(q: string): string {
  return q.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 80);
}

async function searchPixabay(query: string, apiKey: string, format: AspectFormat): Promise<StockClip[]> {
  if (!apiKey) return [];
  const clips: StockClip[] = [];

  const fetchVideos = async (q: string) => {
    try {
      const url = `https://pixabay.com/api/videos/?key=${encodeURIComponent(apiKey)}&q=${encodeURIComponent(q)}&per_page=8&safesearch=true`;
      const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) return;
      const data = (await res.json()) as {
        hits?: Array<{
          id: number;
          tags?: string;
          duration?: number;
          user?: string;
          pageURL?: string;
          videos?: {
            medium?: { url?: string; width?: number; height?: number; thumbnail?: string };
            small?: { url?: string; width?: number; height?: number; thumbnail?: string };
          };
        }>;
      };
      for (const h of data.hits || []) {
        const v = h.videos?.medium || h.videos?.small;
        if (!v?.url) continue;
        clips.push({
          id: `pixabay_v_${h.id}`,
          source: "pixabay",
          mediaType: "video",
          title: h.tags || q,
          thumbnailUrl: v.thumbnail || `https://i.vimeocdn.com/video/${h.id}_640x360.jpg`,
          videoUrl: v.url,
          durationSec: Math.max(3, Number(h.duration || 8)),
          width: Number(v.width || (format === "9:16" ? 720 : 1280)),
          height: Number(v.height || (format === "9:16" ? 1280 : 720)),
          license: "Pixabay Content License (Free)",
          credit: `Video by ${h.user || "Pixabay Creator"} from Pixabay`,
          author: h.user,
          sourcePageUrl: h.pageURL,
        });
      }
    } catch {
      // non-fatal
    }
  };

  await fetchVideos(query);
  if (clips.length === 0) {
    const shortQ = query.split(/\s+/).filter((w) => w.length >= 3).slice(0, 2).join(" ");
    if (shortQ && shortQ !== query) await fetchVideos(shortQ);
  }
  if (clips.length === 0) {
    const single = query.split(/\s+/).find((w) => w.length >= 3);
    if (single) await fetchVideos(single);
  }

  // Photo fallback from Pixabay if few videos
  if (clips.length < 2) {
    try {
      const pUrl = `https://pixabay.com/api/?key=${encodeURIComponent(apiKey)}&q=${encodeURIComponent(query)}&image_type=photo&per_page=4&safesearch=true`;
      const pRes = await fetch(pUrl, { signal: AbortSignal.timeout(7000) });
      if (pRes.ok) {
        const pData = (await pRes.json()) as {
          hits?: Array<{
            id: number;
            tags?: string;
            user?: string;
            pageURL?: string;
            webformatURL?: string;
            largeImageURL?: string;
            webformatWidth?: number;
            webformatHeight?: number;
          }>;
        };
        for (const h of pData.hits || []) {
          const img = h.largeImageURL || h.webformatURL;
          if (!img) continue;
          clips.push({
            id: `pixabay_i_${h.id}`,
            source: "pixabay",
            mediaType: "image",
            title: `${h.tags || query} (Photo Zoom)`,
            thumbnailUrl: h.webformatURL || img,
            videoUrl: img,
            durationSec: 5,
            width: Number(h.webformatWidth || 1280),
            height: Number(h.webformatHeight || 720),
            license: "Pixabay Content License (Free)",
            credit: `Photo by ${h.user || "Pixabay Creator"} from Pixabay`,
            author: h.user,
            sourcePageUrl: h.pageURL,
          });
        }
      }
    } catch {
      // non-fatal
    }
  }

  return clips;
}

async function searchCoverr(query: string, apiKey: string): Promise<StockClip[]> {
  if (!apiKey) return [];
  try {
    const url = `https://api.coverr.co/videos?query=${encodeURIComponent(query)}&page_size=6&urls=true`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      hits?: Array<{
        id: string;
        title?: string;
        duration?: number;
        thumbnail?: string;
        urls?: { mp4?: string; mp4_preview?: string };
        dims?: { width?: number; height?: number };
      }>;
    };
    const out: StockClip[] = [];
    for (const h of data.hits || []) {
      const mp4 = h.urls?.mp4_preview || h.urls?.mp4;
      if (!mp4) continue;
      out.push({
        id: `coverr_${h.id}`,
        source: "coverr",
        mediaType: "video",
        title: h.title || query,
        thumbnailUrl: h.thumbnail || "",
        videoUrl: mp4,
        durationSec: Math.max(3, Math.round(Number(h.duration || 8))),
        width: Number(h.dims?.width || 1280),
        height: Number(h.dims?.height || 720),
        license: "Coverr Free License",
        credit: "Video from Coverr",
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function searchPexels(query: string, apiKey: string): Promise<StockClip[]> {
  if (!apiKey) return [];
  try {
    const url = `https://api.pexels.com/videos/search?query=${encodeURIComponent(query)}&per_page=6`;
    const res = await fetch(url, {
      headers: { Authorization: apiKey },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      videos?: Array<{
        id: number;
        url?: string;
        image?: string;
        duration?: number;
        width?: number;
        height?: number;
        user?: { name?: string };
        video_files?: Array<{ link?: string; width?: number; quality?: string }>;
      }>;
    };
    const out: StockClip[] = [];
    for (const v of data.videos || []) {
      const file =
        v.video_files?.find((f) => f.quality === "hd" || (f.width || 0) <= 1280) ||
        v.video_files?.[0];
      if (!file?.link) continue;
      out.push({
        id: `pexels_${v.id}`,
        source: "pixabay", // treated as stock video
        mediaType: "video",
        title: query,
        thumbnailUrl: v.image || "",
        videoUrl: file.link,
        durationSec: Math.max(3, Number(v.duration || 8)),
        width: Number(v.width || 1280),
        height: Number(v.height || 720),
        license: "Pexels License (Free)",
        credit: `Video by ${v.user?.name || "Creator"} on Pexels`,
        author: v.user?.name,
        sourcePageUrl: v.url,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function searchNasa(query: string): Promise<StockClip[]> {
  try {
    const url = `https://images-api.nasa.gov/search?q=${encodeURIComponent(query)}&media_type=image&page_size=6`;
    const res = await fetch(url, { signal: AbortSignal.timeout(6500) });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      collection?: {
        items?: Array<{
          data?: Array<{ nasa_id?: string; title?: string; photographer?: string }>;
          links?: Array<{ href?: string; rel?: string }>;
        }>;
      };
    };
    const out: StockClip[] = [];
    for (const item of (data.collection?.items || []).slice(0, 4)) {
      const meta = item.data?.[0];
      const thumb = item.links?.find((l) => l.rel === "preview")?.href || item.links?.[0]?.href;
      if (!meta?.nasa_id || !thumb) continue;
      out.push({
        id: `nasa_${meta.nasa_id}`,
        source: "nasa",
        mediaType: "image",
        title: meta.title || query,
        thumbnailUrl: thumb,
        videoUrl: thumb,
        durationSec: 5,
        width: 1280,
        height: 720,
        license: "NASA Public Domain",
        credit: `Image courtesy of NASA${meta.photographer ? ` (${meta.photographer})` : ""}`,
        author: meta.photographer,
        sourcePageUrl: `https://images.nasa.gov/details/${meta.nasa_id}`,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function searchWikimedia(query: string): Promise<StockClip[]> {
  const trySearch = async (q: string): Promise<StockClip[]> => {
    try {
      const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
        `${q} filetype:bitmap`
      )}&gsrlimit=6&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=1080&format=json&origin=*`;
      const res = await fetch(url, {
        headers: { "User-Agent": "HonymeAI/1.0 (https://honyme.ai)" },
        signal: AbortSignal.timeout(6500),
      });
      if (!res.ok) return [];
      const data = (await res.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              pageid: number;
              title?: string;
              imageinfo?: Array<{
                thumburl?: string;
                url?: string;
                width?: number;
                height?: number;
                extmetadata?: {
                  LicenseShortName?: { value?: string };
                  Artist?: { value?: string };
                };
              }>;
            }
          >;
        };
      };
      const out: StockClip[] = [];
      const pages = Object.values(data.query?.pages || {});
      for (const p of pages.slice(0, 4)) {
        const info = p.imageinfo?.[0];
        const imgUrl = info?.thumburl || info?.url;
        if (!imgUrl) continue;
        const lic = info?.extmetadata?.LicenseShortName?.value || "CC / Public Domain";
        const rawArtist = (info?.extmetadata?.Artist?.value || "Wikimedia Contributor")
          .replace(/<[^>]+>/g, "")
          .trim()
          .slice(0, 60);
        out.push({
          id: `wiki_${p.pageid}`,
          source: "wikimedia",
          mediaType: "image",
          title: (p.title || q).replace(/^File:/, "").replace(/\.[^.]+$/, ""),
          thumbnailUrl: imgUrl,
          videoUrl: imgUrl,
          durationSec: 5,
          width: Number(info?.width || 1080),
          height: Number(info?.height || 720),
          license: lic,
          credit: `Photo by ${rawArtist} via Wikimedia Commons (${lic})`,
          author: rawArtist,
          sourcePageUrl: `https://commons.wikimedia.org/?curid=${p.pageid}`,
        });
      }
      return out;
    } catch {
      return [];
    }
  };

  let results = await trySearch(query);
  if (results.length === 0) {
    const shortQ = query.split(/\s+/).filter((w) => w.length >= 3).slice(0, 2).join(" ");
    if (shortQ && shortQ !== query) {
      results = await trySearch(shortQ);
    }
  }
  if (results.length === 0) {
    const single = query.split(/\s+/).find((w) => w.length >= 3) || "nature";
    results = await trySearch(single);
  }
  return results;
}

export async function searchMultiSourceClips(opts: {
  query: string;
  format: AspectFormat;
  settings: AdminSettings;
  userId?: string | null;
}): Promise<StockClip[]> {
  const { query, format, settings, userId } = opts;
  const cleanQ = normalizeQuery(query);
  if (!cleanQ) return [];

  const cacheKey = `${cleanQ}::${format}`;
  let pooled: StockClip[] = [];

  // 1. Check Supabase Postgres cache first (24h TTL)
  try {
    const cached = await dbGet<{ results_json: string; expires_at: string }>(
      "SELECT results_json, expires_at FROM honyme_clip_cache WHERE query_key = ?",
      cacheKey
    );
    if (cached && new Date(cached.expires_at).getTime() > Date.now()) {
      pooled = JSON.parse(cached.results_json) as StockClip[];
    }
  } catch {
    // ignore cache miss
  }

  if (pooled.length === 0) {
    const pixEnabled = settings.api_pixabay_enabled !== "false";
    const pexEnabled = settings.api_pexels_enabled !== "false";
    const pixKey = pixEnabled
      ? (settings.pixabay_api_key || process.env.PIXABAY_API_KEY || "").trim()
      : "";
    const covKey = (settings.coverr_api_key || process.env.COVERR_API_KEY || "").trim();
    const pexKey = pexEnabled
      ? (settings.pexels_api_key || process.env.PEXELS_API_KEY || "").trim()
      : "";

    const [pixRes, covRes, pexRes, wikiRes, nasaRes] = await Promise.allSettled([
      searchPixabay(cleanQ, pixKey, format),
      searchCoverr(cleanQ, covKey),
      searchPexels(cleanQ, pexKey),
      searchWikimedia(cleanQ),
      searchNasa(cleanQ),
    ]);

    const rawAll: StockClip[] = [];
    for (const r of [pixRes, covRes, pexRes]) {
      if (r.status === "fulfilled") rawAll.push(...r.value);
    }
    const videoOnly = rawAll.filter((c) => c.mediaType === "video");
    if (videoOnly.length > 0) {
      // Real stock videos found — keep videos on top and skip static photo fallback
      rawAll.splice(0, rawAll.length, ...videoOnly);
    } else {
      for (const r of [wikiRes, nasaRes]) {
        if (r.status === "fulfilled") rawAll.push(...r.value);
      }
    }

    // Deduplicate by videoUrl
    const seen = new Set<string>();
    pooled = rawAll.filter((c) => {
      if (!c.videoUrl || seen.has(c.videoUrl)) return false;
      seen.add(c.videoUrl);
      return true;
    });

    // Rank: real video clips first, then aspect-ratio fit, then photo fallback
    pooled.sort((a, b) => {
      const aVid = a.mediaType === "video" ? 10 : 0;
      const bVid = b.mediaType === "video" ? 10 : 0;
      const aVert = format === "9:16" && a.height >= a.width ? 4 : format === "16:9" && a.width >= a.height ? 4 : 0;
      const bVert = format === "9:16" && b.height >= b.width ? 4 : format === "16:9" && b.width >= b.height ? 4 : 0;
      return bVid + bVert - (aVid + aVert);
    });

    // Save to cache if non-empty
    if (pooled.length > 0) {
      const now = new Date();
      const exp = new Date(now.getTime() + 24 * 3600 * 1000);
      await dbRun(
        `INSERT INTO honyme_clip_cache (query_key, results_json, expires_at, created_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT (query_key) DO UPDATE SET results_json = EXCLUDED.results_json, expires_at = EXCLUDED.expires_at`,
        cacheKey,
        JSON.stringify(pooled.slice(0, 12)),
        exp.toISOString(),
        now.toISOString()
      ).catch(() => {});
    }
  }

  // Filter out user's hidden clips ('ye clip mat dikhao')
  if (userId && pooled.length > 0) {
    try {
      const hidden = await dbAll<{ clip_id: string }>(
        "SELECT clip_id FROM honyme_hidden_clips WHERE user_id = ?",
        userId
      );
      if (hidden.length > 0) {
        const hiddenSet = new Set(hidden.map((h) => h.clip_id));
        pooled = pooled.filter((c) => !hiddenSet.has(c.id));
      }
    } catch {
      // non-fatal
    }
  }

  return pooled.slice(0, 10);
}

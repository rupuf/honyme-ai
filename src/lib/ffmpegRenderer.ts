import { FFmpeg } from "@ffmpeg/ffmpeg";
import { toBlobURL } from "@ffmpeg/util";
import {
  AspectFormat,
  CaptionScriptMode,
  CaptionStyleId,
  ExportQuality,
  SceneItem,
} from "@/types/honyme";
import { formatCaptionText, renderCaptionOverlayPng } from "./hindiHelper";

let ffmpegInstance: FFmpeg | null = null;

async function getFFmpeg(onStatus: (msg: string) => void): Promise<FFmpeg> {
  if (ffmpegInstance && ffmpegInstance.loaded) return ffmpegInstance;
  onStatus("Preparing video engine...");
  const ff = new FFmpeg();
  const baseURL = "https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd";
  await ff.load({
    coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, "text/javascript"),
    wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, "application/wasm"),
  });
  ffmpegInstance = ff;
  return ff;
}

export function getTargetDimensions(format: AspectFormat, quality: ExportQuality) {
  const is1080 = quality === "1080p";
  if (format === "1:1") return is1080 ? { width: 1080, height: 1080 } : { width: 720, height: 720 };
  if (format === "16:9") return is1080 ? { width: 1920, height: 1080 } : { width: 1280, height: 720 };
  return is1080 ? { width: 1080, height: 1920 } : { width: 720, height: 1280 };
}

async function fetchMediaBytes(url: string): Promise<Uint8Array> {
  const fetchUrl =
    url.startsWith("blob:") || url.startsWith("data:") || url.startsWith("/")
      ? url
      : `/api/media-proxy?url=${encodeURIComponent(url)}`;
  const res = await fetch(fetchUrl);
  if (!res.ok) throw new Error(`Failed to fetch clip (${res.status})`);
  return new Uint8Array(await res.arrayBuffer());
}

export async function renderProjectToMp4(opts: {
  scenes: SceneItem[];
  format: AspectFormat;
  quality: ExportQuality;
  captionStyle: CaptionStyleId;
  captionScriptMode: CaptionScriptMode;
  watermark: boolean;
  voiceoverBlob?: Blob | null;
  onProgress: (pct: number, msg: string) => void;
}): Promise<Blob> {
  const {
    scenes,
    format,
    quality,
    captionStyle,
    captionScriptMode,
    watermark,
    voiceoverBlob,
    onProgress,
  } = opts;

  const { width, height } = getTargetDimensions(format, quality);
  const ff = await getFFmpeg((m) => onProgress(5, m));

  const validScenes = scenes.filter((s) => s.selectedClip?.videoUrl);
  if (validScenes.length === 0) {
    throw new Error("Kam se kam 1 scene me clip select karein.");
  }

  const concatLines: string[] = [];
  const tempFiles: string[] = [];

  for (let i = 0; i < validScenes.length; i++) {
    const s = validScenes[i];
    const clip = s.selectedClip!;
    const pctBase = 10 + Math.round((i / validScenes.length) * 65);
    onProgress(pctBase, `Processing Scene ${i + 1}/${validScenes.length}...`);

    const isImg = clip.mediaType === "image";
    const inName = `in_${i}.${isImg ? "jpg" : "mp4"}`;
    const capName = `cap_${i}.png`;
    const segName = `seg_${i}.mp4`;
    tempFiles.push(inName, capName, segName);

    const mediaBytes = await fetchMediaBytes(clip.videoUrl);
    await ff.writeFile(inName, mediaBytes);

    const captionText = formatCaptionText(s.text, captionScriptMode);
    const capBytes = await renderCaptionOverlayPng({
      text: captionText,
      width,
      height,
      style: captionStyle,
      watermark,
    });
    await ff.writeFile(capName, capBytes);

    const dur = Math.max(2, Math.min(8, Number(s.durationSec || 4)));
    const fadeFilter =
      s.transition === "fade"
        ? `,fade=t=in:st=0:d=0.35,fade=t=out:st=${Math.max(0.5, dur - 0.35).toFixed(2)}:d=0.35`
        : "";

    if (isImg) {
      // Photo fallback with smooth slow-zoom Ken Burns effect
      const frames = Math.round(dur * 25);
      const filterComplex = `[0:v]scale=${width * 2}:${height * 2}:force_original_aspect_ratio=increase,crop=${width * 2}:${height * 2},zoompan=z='min(zoom+0.0012,1.18)':d=${frames}:s=${width}x${height}:fps=25${fadeFilter}[bg];[bg][1:v]overlay=0:0[outv]`;
      await ff.exec([
        "-loop", "1",
        "-i", inName,
        "-i", capName,
        "-filter_complex", filterComplex,
        "-map", "[outv]",
        "-t", String(dur),
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-pix_fmt", "yuv420p",
        "-an",
        segName,
      ]);
    } else {
      const filterComplex = `[0:v]scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},fps=25,setsar=1${fadeFilter}[bg];[bg][1:v]overlay=0:0[outv]`;
      await ff.exec([
        "-stream_loop", "-1",
        "-i", inName,
        "-i", capName,
        "-filter_complex", filterComplex,
        "-map", "[outv]",
        "-t", String(dur),
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-pix_fmt", "yuv420p",
        "-an",
        segName,
      ]);
    }

    concatLines.push(`file '${segName}'`);
  }

  onProgress(82, "Joining all scenes & captions into MP4...");
  await ff.writeFile("concat.txt", new TextEncoder().encode(concatLines.join("\n")));
  tempFiles.push("concat.txt");

  if (voiceoverBlob) {
    const voBytes = new Uint8Array(await voiceoverBlob.arrayBuffer());
    await ff.writeFile("voice.webm", voBytes);
    tempFiles.push("voice.webm");
    await ff.exec([
      "-f", "concat",
      "-safe", "0",
      "-i", "concat.txt",
      "-i", "voice.webm",
      "-c:v", "copy",
      "-c:a", "aac",
      "-shortest",
      "-movflags", "+faststart",
      "final_out.mp4",
    ]);
  } else {
    await ff.exec([
      "-f", "concat",
      "-safe", "0",
      "-i", "concat.txt",
      "-c", "copy",
      "-movflags", "+faststart",
      "final_out.mp4",
    ]);
  }

  onProgress(95, "Preparing MP4 download...");
  const outData = (await ff.readFile("final_out.mp4")) as Uint8Array;
  tempFiles.push("final_out.mp4");

  for (const f of tempFiles) {
    await ff.deleteFile(f).catch(() => {});
  }

  const copy = new Uint8Array(outData.byteLength);
  copy.set(outData);
  onProgress(100, "Done!");
  return new Blob([copy.buffer], { type: "video/mp4" });
}

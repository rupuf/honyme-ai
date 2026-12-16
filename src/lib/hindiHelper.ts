import { CaptionScriptMode, CaptionStyleId, CreditEntry, SceneItem } from "@/types/honyme";

const HINGLISH_TO_DEVANAGARI: Record<string, string> = {
  aaj: "आज", aap: "आप", aapka: "आपका", aapki: "आपकी", aasan: "आसान", ab: "अब",
  agar: "अगर", akela: "अकेला", ameer: "अमीर", aur: "और", asli: "असली",
  baat: "बात", bada: "बड़ा", badi: "बड़ी", bahut: "बहुत", bana: "बना", bas: "बस",
  bataunga: "बताऊंगा", bhi: "भी", bina: "बिना", chai: "चाय", chhota: "छोटा",
  dil: "दिल", din: "दिन", dosto: "दोस्तों", dusri: "दूसरी",
  ek: "एक", fayda: "फायदा", fayde: "फायदे",
  galti: "ग़लती", gaya: "गया",
  hai: "है", hain: "हैं", hamara: "हमारा", har: "हर", hi: "ही", ho: "हो", hota: "होता", hum: "हम",
  is: "इस", isliye: "इसलिए",
  jab: "जब", jaldi: "जल्दी", jeet: "जीत", jo: "जो",
  ka: "का", kabhi: "कभी", kaise: "कैसे", kam: "कम", kar: "कर", karo: "करो",
  ke: "के", ki: "की", ko: "को", kuch: "कुछ", kya: "क्या", kyun: "क्यों",
  lekin: "लेकिन", liye: "लिए", log: "लोग",
  main: "मैं", mein: "में", mera: "मेरा", milta: "मिलता", milti: "मिलती",
  na: "ना", nahi: "नहीं", naya: "नया",
  paisa: "पैसा", paise: "पैसे", par: "पर", pehli: "पहली", phir: "फिर",
  raha: "रहा", rahi: "रही", roz: "रोज़",
  sab: "सब", sabse: "सबसे", sach: "सच", sahi: "सही", samay: "समय",
  se: "से", sirf: "सिर्फ", subah: "सुबह",
  tab: "तब", tak: "तक", tera: "तेरा", tha: "था", thi: "थी", toh: "तो", tum: "तुम",
  waqt: "वक़्त", woh: "वो",
  ya: "या", yeh: "यह", ye: "ये",
};

export function formatCaptionText(text: string, mode: CaptionScriptMode): string {
  if (mode === "roman") return text;
  return text
    .split(/(\s+)/)
    .map((tok) => {
      const clean = tok.toLowerCase().replace(/[^a-z]/g, "");
      if (clean && HINGLISH_TO_DEVANAGARI[clean]) {
        return tok.replace(/[a-zA-Z]+/, HINGLISH_TO_DEVANAGARI[clean]);
      }
      return tok;
    })
    .join("");
}

export function buildCreditsList(scenes: SceneItem[]): CreditEntry[] {
  const entries: CreditEntry[] = [];
  for (const s of scenes) {
    if (!s.selectedClip) continue;
    entries.push({
      sceneIndex: s.index + 1,
      source: s.selectedClip.source,
      title: s.selectedClip.title,
      credit: s.selectedClip.credit,
      license: s.selectedClip.license,
      sourcePageUrl: s.selectedClip.sourcePageUrl,
    });
  }
  return entries;
}

export function formatCreditsText(title: string, scenes: SceneItem[]): string {
  const list = buildCreditsList(scenes);
  const lines = [
    `Honyme AI — Video Credits & Licenses`,
    `Project: ${title}`,
    `Generated: ${new Date().toISOString()}`,
    `========================================`,
    "",
  ];
  for (const c of list) {
    lines.push(`Scene ${c.sceneIndex}: [${c.source.toUpperCase()}] ${c.title}`);
    lines.push(`  Credit:  ${c.credit}`);
    lines.push(`  License: ${c.license}`);
    if (c.sourcePageUrl) lines.push(`  Link:    ${c.sourcePageUrl}`);
    lines.push("");
  }
  return lines.join("\n");
}

export function renderCaptionOverlayPng(opts: {
  text: string;
  width: number;
  height: number;
  style: CaptionStyleId;
  watermark: boolean;
}): Promise<Uint8Array> {
  const { text, width, height, style, watermark } = opts;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(new Uint8Array());

  ctx.clearRect(0, 0, width, height);

  const fontSize = Math.round(width * (width > height ? 0.036 : 0.056));
  ctx.font = `800 ${fontSize}px "Inter", "Noto Sans Devanagari", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Word wrap
  const maxLineW = width * 0.82;
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxLineW && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);

  const lineHeight = fontSize * 1.32;
  const boxCenterY = height * 0.77;
  const startY = boxCenterY - ((lines.length - 1) * lineHeight) / 2;

  if (style === "neon-box") {
    const widest = Math.max(...lines.map((l) => ctx.measureText(l).width), 120);
    const padX = fontSize * 0.7;
    const padY = fontSize * 0.45;
    const boxW = widest + padX * 2;
    const boxH = lines.length * lineHeight + padY;
    ctx.fillStyle = "rgba(10, 10, 14, 0.82)";
    ctx.beginPath();
    ctx.roundRect(width / 2 - boxW / 2, startY - lineHeight / 2 - padY / 2, boxW, boxH, 16);
    ctx.fill();
    ctx.strokeStyle = "#FF5A1F";
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  lines.forEach((line, idx) => {
    const y = startY + idx * lineHeight;
    if (style === "minimal-clean") {
      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fillRect(width / 2 - ctx.measureText(line).width / 2 - 14, y - fontSize * 0.6, ctx.measureText(line).width + 28, fontSize * 1.2);
      ctx.fillStyle = "#FFFFFF";
      ctx.fillText(line, width / 2, y);
    } else {
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = Math.max(4, Math.round(fontSize * 0.22));
      ctx.strokeText(line, width / 2, y);
      ctx.fillStyle = style === "karaoke-gold" ? "#FACC15" : "#FFFFFF";
      ctx.fillText(line, width / 2, y);
    }
  });

  if (watermark) {
    const wmSize = Math.max(16, Math.round(width * 0.028));
    ctx.font = `700 ${wmSize}px system-ui, sans-serif`;
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255,255,255,0.62)";
    ctx.fillText("Honyme AI", width - 24, 34);
  }

  return new Promise((resolve) => {
    canvas.toBlob(async (blob) => {
      if (!blob) {
        resolve(new Uint8Array());
        return;
      }
      const buf = await blob.arrayBuffer();
      resolve(new Uint8Array(buf));
    }, "image/png");
  });
}

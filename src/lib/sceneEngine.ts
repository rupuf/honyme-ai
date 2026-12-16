import { AdminSettings, SceneItem, TemplateKind } from "@/types/honyme";
import { generateId } from "./crypto";

const STOPWORDS = new Set([
  "the", "is", "are", "was", "were", "a", "an", "and", "or", "but", "if", "to", "of", "in",
  "on", "for", "with", "this", "that", "it", "you", "your", "we", "they", "my", "me",
  "hai", "hain", "ho", "tha", "thi", "the", "ka", "ki", "ke", "ko", "se", "me", "mein",
  "par", "aur", "ya", "bhi", "toh", "to", "kya", "kyu", "kyun", "kese", "kaise", "ab",
  "ek", "ye", "yeh", "wo", "woh", "jo", "jab", "tab", "hum", "tum", "aap", "mera", "tera",
  "kr", "kar", "karo", "krna", "raha", "rahi", "rahe", "gaya", "gayi", "sakta", "sakte",
  "nahi", "nhi", "na", "mat", "bahut", "bohot", "sab", "kuch", "sirf", "bas", "hi",
]);

const ABSTRACT_VISUAL_MAP: Array<[RegExp, string]> = [
  [/stress|tension|pareshan|headache|overthink|anxiety/i, "person holding head at desk"],
  [/money|paisa|paise|rupee|income|rich|ameer|salary|profit|business/i, "counting cash money laptop"],
  [/dil|heartbreak|sad|dukhi|akela|lonely|breakup|cry|rona/i, "lonely person rain window"],
  [/success|jeet|win|goal|growth|viral|grow|top/i, "person celebrating mountain sunrise"],
  [/ai|robot|future|tech|code|coding|software|app|laptop|computer/i, "futuristic neon computer screen"],
  [/phone|mobile|reel|shorts|scroll|instagram|youtube/i, "person scrolling smartphone night"],
  [/chai|tea|tapri|coffee|morning|subah/i, "hot steaming tea cup morning"],
  [/mandir|temple|bhagwan|god|spiritual|peace|shanti/i, "indian temple architecture sunrise"],
  [/city|india|mumbai|delhi|gali|street|traffic/i, "busy city street lights evening"],
  [/gym|fitness|workout|body|health|run/i, "fitness workout gym training"],
  [/book|study|padhai|learn|school|exam|student/i, "student reading book desk lamp"],
  [/time|waqt|samay|clock|late|fast|jaldi/i, "clock ticking hourglass time"],
  [/space|moon|stars|planet|universe|earth|nasa/i, "earth from space stars"],
  [/fire|aag|energy|motivation|hustle|power/i, "sparks fire dark dramatic"],
];

export function extractVisualKeywords(sceneText: string, template: TemplateKind): string[] {
  const keywords: string[] = [];
  for (const [pattern, visual] of ABSTRACT_VISUAL_MAP) {
    if (pattern.test(sceneText)) {
      keywords.push(visual);
    }
  }

  const words = sceneText
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));

  if (words.length >= 2) {
    keywords.push(`${words[0]} ${words[1]}`);
  } else if (words.length === 1) {
    keywords.push(words[0]);
  }

  const templateFallback: Record<TemplateKind, string> = {
    Reel: "creator studio neon aesthetic",
    Shorts: "fast dynamic city motion",
    Ad: "modern product lifestyle studio",
    Story: "cinematic moody silhouette",
    Facts: "planet earth technology data",
    Motivation: "sunrise runner mountain peak",
  };

  if (keywords.length === 0) {
    keywords.push(templateFallback[template]);
  }

  return Array.from(new Set(keywords)).slice(0, 3);
}

export function splitScriptLocally(opts: {
  script: string;
  template: TemplateKind;
  maxDurationSec: number;
}): SceneItem[] {
  const { script, template, maxDurationSec } = opts;
  const rawChunks = script
    .replace(/\r/g, "")
    .split(/(?<=[.!?।])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  // Merge tiny chunks & split overly long chunks so each scene is ~3-6s
  const sentences: string[] = [];
  for (const chunk of rawChunks) {
    const words = chunk.split(/\s+/);
    if (words.length <= 14) {
      sentences.push(chunk);
    } else {
      for (let i = 0; i < words.length; i += 10) {
        sentences.push(words.slice(i, i + 10).join(" "));
      }
    }
  }

  const capped = sentences.slice(0, 12);
  let total = 0;
  const scenes: SceneItem[] = [];

  for (let i = 0; i < capped.length; i++) {
    const text = capped[i];
    const wordCount = text.split(/\s+/).filter(Boolean).length;
    const rawDur = Math.min(6, Math.max(3, Number((wordCount * 0.42 + 1.2).toFixed(1))));
    if (total + rawDur > maxDurationSec && scenes.length >= 2) break;
    const dur = Math.min(rawDur, Math.max(3, Number((maxDurationSec - total).toFixed(1))));
    total += dur;

    scenes.push({
      id: generateId("scn"),
      index: i,
      text,
      durationSec: dur,
      keywords: extractVisualKeywords(text, template),
      isHook: i === 0,
      transition: i === 0 ? "cut" : "fade",
      selectedClip: null,
      options: [],
    });
  }

  return scenes;
}

async function callConfiguredTextAI(
  settings: AdminSettings,
  prompt: string
): Promise<string | null> {
  const provider = settings.ai_provider;
  const model = settings.ai_model;

  try {
    if (provider === "openai" && settings.openai_api_key.trim()) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${settings.openai_api_key.trim()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: model || "gpt-4o-mini",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.5,
          max_tokens: 1200,
        }),
        signal: AbortSignal.timeout(18000),
      });
      if (!res.ok) return null;
      const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      return j.choices?.[0]?.message?.content || null;
    }

    if (provider === "groq" && settings.groq_api_key.trim()) {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${settings.groq_api_key.trim()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: model || "llama-3.3-70b-versatile",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.5,
          max_tokens: 1200,
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) return null;
      const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      return j.choices?.[0]?.message?.content || null;
    }

    if (provider === "gemini" && settings.gemini_api_key.trim()) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model || "gemini-2.5-flash"
        )}:generateContent?key=${encodeURIComponent(settings.gemini_api_key.trim())}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.5 },
          }),
          signal: AbortSignal.timeout(18000),
        }
      );
      if (!res.ok) return null;
      const j = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      return j.candidates?.[0]?.content?.parts?.[0]?.text || null;
    }
  } catch {
    return null;
  }
  return null;
}

export async function splitScriptWithAI(opts: {
  script: string;
  template: TemplateKind;
  maxDurationSec: number;
  settings: AdminSettings;
}): Promise<{ scenes: SceneItem[]; usedAi: boolean }> {
  const { script, template, maxDurationSec, settings } = opts;

  const prompt = `Split this short-form "${template}" script into 4 to 10 scenes (each 3-6 seconds, total <= ${maxDurationSec}s).
For each scene, provide 2-3 short, concrete 1-2 word English stock-video search keywords (e.g. "stressed man", "laptop typing", "city night", "hot tea", "sunrise runner") that find real stock video clips accurately.
Return ONLY valid JSON:
{
  "scenes": [
    { "text": "exact scene narration", "durationSec": 4, "keywords": ["visual keyword 1", "visual keyword 2"] }
  ]
}

Script:
"""
${script.slice(0, 2500)}
"""`;

  const raw = await callConfiguredTextAI(settings, prompt);
  if (raw) {
    try {
      const s = raw.indexOf("{");
      const e = raw.lastIndexOf("}");
      const parsed = JSON.parse(s >= 0 && e > s ? raw.slice(s, e + 1) : raw) as {
        scenes?: Array<{ text?: string; durationSec?: number; keywords?: string[] }>;
      };
      if (Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
        let total = 0;
        const out: SceneItem[] = [];
        for (let i = 0; i < parsed.scenes.slice(0, 12).length; i++) {
          const item = parsed.scenes[i];
          const dur = Math.min(6, Math.max(3, Number(item.durationSec || 4)));
          if (total + dur > maxDurationSec && out.length >= 2) break;
          total += dur;
          const text = String(item.text || "").trim();
          if (!text) continue;
          out.push({
            id: generateId("scn"),
            index: out.length,
            text,
            durationSec: dur,
            keywords:
              Array.isArray(item.keywords) && item.keywords.length > 0
                ? item.keywords.slice(0, 3)
                : extractVisualKeywords(text, template),
            isHook: out.length === 0,
            transition: out.length === 0 ? "cut" : "fade",
            selectedClip: null,
            options: [],
          });
        }
        if (out.length > 0) return { scenes: out, usedAi: true };
      }
    } catch {
      // fall through to local splitter
    }
  }

  return {
    scenes: splitScriptLocally({ script, template, maxDurationSec }),
    usedAi: false,
  };
}

export async function writeScriptFromTopic(opts: {
  topic: string;
  template: TemplateKind;
  language: "Hinglish" | "English";
  settings: AdminSettings;
}): Promise<{ script: string; usedAi: boolean }> {
  const { topic, template, language, settings } = opts;
  const langRule =
    language === "Hinglish"
      ? "Write in crisp, punchy Indian creator Hinglish (Hindi in Roman script + English terms)."
      : "Write in crisp, punchy English.";

  const prompt = `Write a 40-second (${template} style, ~70-90 words) viral short video script about: "${topic}".
Include a strong 0-3s scroll-stopping hook, 4-5 punchy lines, and a clear ending CTA.
${langRule}
Return ONLY valid JSON: { "script": "line 1. line 2. line 3..." }`;

  const raw = await callConfiguredTextAI(settings, prompt);
  if (raw) {
    try {
      const s = raw.indexOf("{");
      const e = raw.lastIndexOf("}");
      const parsed = JSON.parse(s >= 0 && e > s ? raw.slice(s, e + 1) : raw) as {
        script?: string;
      };
      if (parsed.script?.trim()) {
        return { script: parsed.script.trim(), usedAi: true };
      }
    } catch {
      // fallback
    }
  }

  const fallback =
    language === "Hinglish"
      ? `90% log ${topic} ke baare mein yeh sabse badi galti karte hain. Aaj main aapko 40 second mein asli sach bataunga. Pehli baat, bina plan ke shuru karna sabse bada loss hai. Dusri baat, roz sirf 15 minute smart practice aapko baaki sabse aage le jaati hai. Agar aap bhi ${topic} master karna chahte ho, toh abhi is video ko save karo aur comment mein YES likho.`
      : `90% of people make this exact mistake with ${topic}. In the next 40 seconds, here is what actually works. First, stop guessing and focus on one clear system. Second, consistent daily execution beats overnight hacks every single time. Save this video right now and comment YES if you want the full breakdown.`;

  return { script: fallback, usedAi: false };
}

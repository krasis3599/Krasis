import type { Lang } from "@/lib/mock/emberOak";

const DEVANAGARI = /[\u0900-\u097F]/;
const MARATHI_MARKERS = /(आहे|करा|माझ्या|माझा|आपल्या|नाही|किती|कसा|झाला|उद्या|साठी|ऑफर बनव|बघ)/;
const HINGLISH_MARKERS = /\b(karo|kar|bana|banao|chahiye|kya|hai|kaisa|kitna|kitne|mera|mere|meri|bhej|bhejo|wala|wale|kal|aaj|hafte|hafta|purane|thoda|accha|acha|haan|nahi|lagao|do)\b/i;

export function detectLang(text: string): Lang {
  if (DEVANAGARI.test(text)) return MARATHI_MARKERS.test(text) ? "mr" : "hi";
  if (HINGLISH_MARKERS.test(text)) return "hinglish";
  return "en";
}

/** Pick the reply in the owner's language. */
export function say(lang: Lang, t: { en: string; hi?: string; mr?: string; hinglish?: string }): string {
  return t[lang] ?? (lang === "mr" ? t.hi : undefined) ?? t.en;
}

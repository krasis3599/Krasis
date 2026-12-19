"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * The owner's own AI key — Anthropic (Claude) or Google AI Studio (Gemini, free) — kept
 * only in this browser's localStorage. It is never bundled, committed or sent anywhere
 * except straight to that provider's API.
 * With no key, the chat runs on the scripted brain.
 */
type AIState = {
  apiKey: string;
  /** Set when the API rejected the key, so the UI can ask for a new one. */
  invalid: boolean;
  setKey: (k: string) => void;
  clear: () => void;
  markInvalid: () => void;
};

export const useAI = create<AIState>()(
  persist(
    (set) => ({
      apiKey: "",
      invalid: false,
      setKey: (k) => set({ apiKey: k.trim(), invalid: false }),
      clear: () => set({ apiKey: "", invalid: false }),
      markInvalid: () => set({ invalid: true }),
    }),
    { name: "k1-ai", version: 1 },
  ),
);

export const hasLiveBrain = () => {
  const s = useAI.getState();
  return Boolean(s.apiKey) && !s.invalid;
};

/** Shape check only: catches pasted junk before a request goes out. */
export const looksLikeKey = (k: string) => /^sk-ant-[A-Za-z0-9_-]{20,}$/.test(k.trim()) || isGeminiKey(k);
/** Google AI Studio keys: the older "AIza…" form and the newer "AQ.…" form. */
export const isGeminiKey = (k: string) => /^(AIza[A-Za-z0-9_-]{30,}|AQ\.[A-Za-z0-9_-]{30,})$/.test(k.trim());

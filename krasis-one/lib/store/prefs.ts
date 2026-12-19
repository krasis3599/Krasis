"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Lang = "en" | "hi" | "mr";

type Prefs = {
  haptics: boolean;
  reduceMotion: "system" | "on" | "off";
  reduceTransparency: "system" | "on" | "off";
  tilt: boolean;
  refraction: boolean;
  lang: Lang;
  /** Wallpaper id per tenant (falls back to the default painting). */
  wallpaper: Record<string, string>;
  set: (patch: Partial<Omit<Prefs, "set">>) => void;
};

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      haptics: true,
      reduceMotion: "system",
      reduceTransparency: "system",
      tilt: false,
      refraction: true,
      lang: "en",
      wallpaper: {},
      set: (patch) => set(patch),
    }),
    { name: "k1-prefs", version: 1 },
  ),
);

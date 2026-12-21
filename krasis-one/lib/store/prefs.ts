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
  /** Dark (default) or light glass. */
  theme: "dark" | "light";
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
      theme: "dark",
      wallpaper: {},
      set: (patch) => set(patch),
    }),
    {
      name: "k1-prefs",
      version: 2,
      // v2: backgrounds are fixed (black / white), so drop any background saved on this device.
      migrate: (state) => ({ ...(state as object), wallpaper: {} }) as Prefs,
    },
  ),
);

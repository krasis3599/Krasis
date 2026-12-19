"use client";

import { usePrefs } from "@/lib/store/prefs";
import { useMediaQuery } from "./useMediaQuery";

/** True when motion should be reduced — system setting or the in-app override. */
export function useIsReducedMotion(): boolean {
  const pref = usePrefs((s) => s.reduceMotion);
  const system = useMediaQuery("(prefers-reduced-motion: reduce)");
  return pref === "on" || (pref === "system" && system);
}

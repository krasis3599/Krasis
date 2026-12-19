import { usePrefs } from "@/lib/store/prefs";

/** A tiny tap on supporting phones. Silent everywhere else. */
export function haptic(ms = 8): void {
  if (typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  if (!usePrefs.getState().haptics) return;
  try {
    navigator.vibrate(ms);
  } catch {
    /* some browsers throw without a user gesture */
  }
}

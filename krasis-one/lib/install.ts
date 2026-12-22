"use client";
import { useEffect, useState } from "react";

/** The browser's own "Install app" prompt (Chrome, Edge, Android). */
export type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export type Platform = "mac-safari" | "mac-other" | "windows" | "iphone" | "android" | "other";

export function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac; a touch screen gives it away.
  const ipad = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/.test(ua) || ipad) return "iphone";
  if (/Android/.test(ua)) return "android";
  if (/Macintosh|Mac OS X/.test(ua)) return /Safari\//.test(ua) && !/Chrome\/|Chromium\/|Edg\/|Firefox\//.test(ua) ? "mac-safari" : "mac-other";
  if (/Windows/.test(ua)) return "windows";
  return "other";
}

export const isInstalled = () =>
  typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true);

// The prompt can fire before React mounts: catch it as early as this module loads.
let early: InstallEvent | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    early = e as InstallEvent;
  });
}

/** The install prompt if the browser offers one, and whether the app is already installed. */
export function useInstall() {
  const [evt, setEvt] = useState<InstallEvent | null>(() => early);
  const [installed, setInstalled] = useState(false);
  const [platform, setPlatform] = useState<Platform>("other");
  useEffect(() => {
    // Read after mount so the server render and the first client render match.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setInstalled(isInstalled());
    setPlatform(detectPlatform());
    if (early) setEvt(early);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      early = e as InstallEvent;
      setEvt(early);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  const install = async () => {
    if (!evt) return false;
    await evt.prompt();
    const r = await evt.userChoice;
    early = null;
    setEvt(null);
    if (r.outcome === "accepted") setInstalled(true);
    return r.outcome === "accepted";
  };
  return { canPrompt: Boolean(evt), install, installed, platform };
}

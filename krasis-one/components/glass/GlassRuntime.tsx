"use client";

import { useEffect } from "react";
import { usePrefs } from "@/lib/store/prefs";
import { lensFilterId } from "@/lib/glass/lensRegistry";

function isChromium(): boolean {
  const uad = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData;
  if (uad?.brands) return uad.brands.some((b) => /Chromium|Google Chrome|Microsoft Edge/.test(b.brand));
  return /Chrome\//.test(navigator.userAgent) && !/Edg\/|OPR\//.test(navigator.userAgent) && !/Safari\/(?!537)/.test(navigator.userAgent);
}

/**
 * Mounted once at the root. Provides:
 *  - the SVG refraction filter (#k1-refract) and its feature detection
 *  - delegated pointer tracking → --mx/--my on [data-specular] surfaces (no React re-renders)
 *  - press state for touch (data-pressed)
 *  - reduced motion / transparency attributes, tab-visibility pause, optional tilt
 */
export function GlassRuntime() {
  const { reduceMotion, reduceTransparency, refraction, tilt, lang, theme } = usePrefs();

  // Light / dark → <html data-theme>, the browser chrome colour and native controls.
  useEffect(() => {
    const html = document.documentElement;
    if (theme === "light") html.dataset.theme = "light";
    else delete html.dataset.theme;
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", theme === "light" ? "#FFFFFF" : "#000000"));
  }, [theme]);

  // Preferences → <html> attributes
  useEffect(() => {
    const html = document.documentElement;
    const mqMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mqTrans = window.matchMedia("(prefers-reduced-transparency: reduce)");
    const apply = () => {
      const motionReduced = reduceMotion === "on" || (reduceMotion === "system" && mqMotion.matches);
      const transReduced = reduceTransparency === "on" || (reduceTransparency === "system" && mqTrans.matches);
      html.dataset.motion = motionReduced ? "reduced" : "full";
      html.dataset.transparency = transReduced ? "reduced" : "full";
      const capable = (navigator.hardwareConcurrency ?? 4) >= 4;
      html.dataset.refract = refraction && !motionReduced && !transReduced && capable && isChromium() ? "on" : "off";
    };
    apply();
    mqMotion.addEventListener("change", apply);
    mqTrans.addEventListener("change", apply);
    return () => {
      mqMotion.removeEventListener("change", apply);
      mqTrans.removeEventListener("change", apply);
    };
  }, [reduceMotion, reduceTransparency, refraction]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // Delegated specular + press tracking
  useEffect(() => {
    let frame = 0;
    let pending: { el: HTMLElement; x: number; y: number } | null = null;
    const flush = () => {
      frame = 0;
      if (!pending) return;
      const { el, x, y } = pending;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${(((x - r.left) / r.width) * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(((y - r.top) / r.height) * 100).toFixed(1)}%`);
      pending = null;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" && e.buttons === 0) return;
      const el = (e.target as Element | null)?.closest?.<HTMLElement>("[data-specular]");
      if (!el) return;
      pending = { el, x: e.clientX, y: e.clientY };
      if (!frame) frame = requestAnimationFrame(flush);
    };
    const onDown = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest?.<HTMLElement>("[data-specular]");
      if (!el) return;
      el.setAttribute("data-pressed", "");
      onMove(e);
      const up = () => {
        el.removeAttribute("data-pressed");
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
      };
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    };
    const onVis = () => {
      if (document.hidden) document.documentElement.setAttribute("data-hidden", "");
      else document.documentElement.removeAttribute("data-hidden");
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("visibilitychange", onVis);
      cancelAnimationFrame(frame);
    };
  }, []);

  // Lensing: give every .glass element a displacement filter matched to its size and radius.
  useEffect(() => {
    const html = document.documentElement;
    const pending = new Set<HTMLElement>();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const apply = () => {
      timer = null;
      if (html.dataset.refract !== "on") {
        pending.clear();
        return;
      }
      for (const el of pending) {
        if (!el.isConnected || el.dataset.lens === "off") continue;
        const w = el.offsetWidth;
        const h = el.offsetHeight;
        if (w < 8 || h < 8 || w * h > 1_400_000) continue;
        const r = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
        const strength = Number(el.dataset.lensStrength ?? 1);
        el.style.setProperty("--lens", `url(#${lensFilterId(w, h, r, strength)})`);
      }
      pending.clear();
    };
    const schedule = (el: HTMLElement) => {
      pending.add(el);
      if (timer) clearTimeout(timer);
      timer = setTimeout(apply, 90);
    };
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) schedule(e.target as HTMLElement);
    });
    const watch = (root: ParentNode) => {
      root.querySelectorAll<HTMLElement>(".glass").forEach((el) => {
        if (!el.dataset.lensWatched) {
          el.dataset.lensWatched = "1";
          ro.observe(el);
        }
      });
    };
    watch(document);
    const mo = new MutationObserver((muts) => {
      for (const m of muts)
        m.addedNodes.forEach((n) => {
          if (!(n instanceof HTMLElement)) return;
          if (n.classList.contains("glass") && !n.dataset.lensWatched) {
            n.dataset.lensWatched = "1";
            ro.observe(n);
          }
          watch(n);
        });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    const refresh = new MutationObserver(() => document.querySelectorAll<HTMLElement>(".glass").forEach(schedule));
    refresh.observe(html, { attributes: true, attributeFilter: ["data-refract"] });
    return () => {
      ro.disconnect();
      mo.disconnect();
      refresh.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, []);

  // Optional device tilt → default highlight position
  useEffect(() => {
    if (!tilt) return;
    const html = document.documentElement;
    const onOrient = (e: DeviceOrientationEvent) => {
      const gx = Math.max(-30, Math.min(30, e.gamma ?? 0));
      const by = Math.max(-30, Math.min(30, (e.beta ?? 45) - 45));
      html.style.setProperty("--tilt-mx", `${50 + gx * 1.6}%`);
      html.style.setProperty("--tilt-my", `${10 + by * 1.4}%`);
    };
    window.addEventListener("deviceorientation", onOrient);
    return () => {
      window.removeEventListener("deviceorientation", onOrient);
      html.style.removeProperty("--tilt-mx");
      html.style.removeProperty("--tilt-my");
    };
  }, [tilt]);

  return null;
}

"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePrefs } from "@/lib/store/prefs";
import { useEffect } from "react";
import { defaultLightWallpaper, defaultWallpaper, isSolid, wallpaperById, wallpaperSrc } from "@/lib/wallpapers";
import { useMounted } from "@/lib/hooks/useMounted";
// The wallpaper key stays the same as before, without pulling the demo data into every page.
const DEFAULT_TENANT = "ember-oak";

export function useWallpaperId(tenant = DEFAULT_TENANT) {
  void tenant;
  // The background is fixed: pure black in dark mode, pure white in light mode.
  const light = usePrefs((s) => s.theme === "light");
  const mounted = useMounted();
  return mounted && light ? defaultLightWallpaper : defaultWallpaper;
}

/** Full-screen public-domain painting with a slow Ken Burns drift, a soft vignette and a light darkening layer. */
export function Wallpaper() {
  const id = useWallpaperId();
  const wp = wallpaperById(id);
  const solid = isSolid(wp);
  const light = solid && !!wp.light;
  // A light background makes the glass more solid (see glass.css) so text stays readable.
  useEffect(() => {
    document.documentElement.toggleAttribute("data-backdrop-light", light);
  }, [light]);
  // Brighter paintings get a touch more darkening so smoked glass stays readable.
  const dim = solid ? 0 : Math.min(0.34, Math.max(0.1, (wp.luminance - 0.25) * 0.55 + 0.14));
  return (
    <div className="k1-wallpaper" aria-hidden="true" style={{ ["--wp-dim" as string]: dim.toFixed(2) }}>
      <AnimatePresence initial={false}>
        <motion.div key={wp.id} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
          {solid ? (
            <div className="absolute inset-0" style={{ background: wp.fill }} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className="k1-wallpaper__img"
              src={wallpaperSrc(wp.id, 1440)}
              srcSet={`${wallpaperSrc(wp.id, 828)} 828w, ${wallpaperSrc(wp.id, 1440)} 1440w, ${wallpaperSrc(wp.id, 2560)} 2560w`}
              sizes="100vw"
              alt=""
              decoding="async"
              fetchPriority="high"
              style={{ backgroundImage: `url(${wp.lqip})`, backgroundSize: "cover" }}
            />
          )}
        </motion.div>
      </AnimatePresence>
      {!solid && <div className="k1-wallpaper__shade" />}
    </div>
  );
}

import type { Transition } from "motion/react";

/** Spring presets. Everything in the UI moves on one of these — never linear. */
export const spring = {
  /** Buttons, toggles, small things that should feel instant. */
  snappy: { type: "spring", stiffness: 420, damping: 30, mass: 0.8 },
  /** Cards, sheets, standard layout moves. */
  soft: { type: "spring", stiffness: 220, damping: 26, mass: 1 },
  /** Droplets and morphs: a touch of overshoot. */
  liquid: { type: "spring", stiffness: 520, damping: 22, mass: 0.7 },
  /** Big page-level transitions. */
  gentle: { type: "spring", stiffness: 140, damping: 22, mass: 1.1 },
  /** Press feedback. */
  press: { type: "spring", stiffness: 600, damping: 30, mass: 0.6 },
} as const satisfies Record<string, Transition>;

export const duration = { micro: 0.15, std: 0.28, big: 0.52 } as const;

/** Staggered "fade + rise + blur-to-sharp" reveal. */
export const reveal = {
  hidden: { opacity: 0, y: 10, filter: "blur(6px)" },
  show: (i = 0) => ({
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { ...spring.soft, delay: i * 0.045 },
  }),
};

/** Reduced-motion variant of reveal: opacity only. */
export const revealReduced = {
  hidden: { opacity: 0 },
  show: (i = 0) => ({ opacity: 1, transition: { duration: duration.std, delay: i * 0.03 } }),
};

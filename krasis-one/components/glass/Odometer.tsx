"use client";

import { animate, motion, useInView, useMotionValue, useSpring, useTransform } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { useIsReducedMotion } from "@/lib/hooks/useReducedMotion";
import { inr, num } from "@/lib/format/money";

function Digit({ d, index, run }: { d: number; index: number; run: boolean }) {
  // Strip 0–9 twice; entering spins from 0 through one full turn to land on 10+d.
  const target = run ? 10 + d : 0;
  const y = useSpring(0, { stiffness: 90, damping: 18, mass: 0.9 + index * 0.06 });
  useEffect(() => {
    y.set(target);
  }, [target, y]);
  const ty = useTransform(y, (v) => `${-v}em`);
  return (
    <span className="relative inline-block h-[1em] w-[0.62em] overflow-hidden" aria-hidden="true">
      <motion.span className="absolute inset-x-0 top-0 flex flex-col items-center" style={{ y: ty }}>
        {Array.from({ length: 20 }, (_, i) => (
          <span key={i} className="block h-[1em] leading-none">
            {i % 10}
          </span>
        ))}
      </motion.span>
    </span>
  );
}

/** Digit-by-digit rolling number. Starts when scrolled into view. ₹ formatting by default. */
export function Odometer({ value, format = "inr", className }: { value: number; format?: "inr" | "num"; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-10% 0px" });
  const reduced = useIsReducedMotion();
  const text = format === "inr" ? inr(value) : num(value);
  let digitIndex = 0;
  return (
    <span ref={ref} className={cn("k1-num inline-flex items-baseline leading-none", className)}>
      <span className="sr-only">{text}</span>
      {reduced
        ? <span aria-hidden="true">{text}</span>
        : [...text].map((ch, i) => {
            if (/\d/.test(ch)) {
              const idx = digitIndex++;
              return <Digit key={i} d={Number(ch)} index={idx} run={inView} />;
            }
            return (
              <span key={i} aria-hidden="true" className={cn(ch === "," && "w-[0.28em]", ch === "₹" && "mr-[0.04em]")}>
                {ch}
              </span>
            );
          })}
    </span>
  );
}

/** Smooth count-up for plain numbers (counts, percentages). */
export function CountUp({ value, format = (v: number) => num(v), className }: { value: number; format?: (v: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const mv = useMotionValue(0);
  const [display, setDisplay] = useState(() => format(0));
  const reduced = useIsReducedMotion();
  const fmt = useRef(format);
  useLayoutEffect(() => {
    fmt.current = format;
  });
  useEffect(() => {
    if (!inView) return;
    if (reduced) {
      mv.set(value);
      setDisplay(fmt.current(value));
      return;
    }
    const c = animate(mv, value, { type: "spring", stiffness: 70, damping: 20, restDelta: 0.5, onUpdate: (v) => setDisplay(fmt.current(v)) });
    return () => c.stop();
  }, [inView, value, mv, reduced]);
  return (
    <span ref={ref} className={cn("k1-num", className)} aria-label={format(value)}>
      {display}
    </span>
  );
}

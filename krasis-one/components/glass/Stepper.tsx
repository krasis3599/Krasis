"use client";

import { AnimatePresence, motion } from "motion/react";
import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { haptic } from "@/lib/haptics";
import { spring } from "@/lib/motion";

export function Stepper({
  value,
  onChange,
  min = 0,
  max = 99,
  step = 1,
  label,
  format,
  className,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  format?: (v: number) => string;
  className?: string;
}) {
  // Direction of the last change, derived from the previous value (no refs read in render).
  const [prev, setPrev] = useState(value);
  const [dir, setDir] = useState(1);
  if (prev !== value) {
    setPrev(value);
    setDir(value > prev ? 1 : -1);
  }
  const set = (v: number) => {
    const next = Math.min(max, Math.max(min, v));
    if (next === value) return;
    haptic(4);
    onChange(next);
  };
  const btn =
    "inline-flex size-9 items-center justify-center rounded-full text-ink outline-none transition-[background-color,transform] duration-200 hover:bg-white/[0.08] active:scale-90 disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-accent";
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("glass inline-flex h-11 items-center gap-1 px-1", className)}
      data-variant="thin"
      data-shape="pill"
      style={{ "--g-radius": "999px" } as never}
    >
      <button type="button" className={btn} onClick={() => set(value - step)} disabled={value <= min} aria-label={`Decrease ${label}`}>
        <Minus className="size-4" strokeWidth={2} />
      </button>
      <div className="relative h-6 min-w-14 overflow-hidden text-center" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.span
            key={value}
            custom={dir}
            className="k1-num absolute inset-0 text-17 font-semibold text-ink"
            initial={{ y: dir * 18, opacity: 0, filter: "blur(3px)" }}
            animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
            exit={{ y: dir * -18, opacity: 0, filter: "blur(3px)" }}
            transition={spring.snappy}
          >
            {format ? format(value) : value}
          </motion.span>
        </AnimatePresence>
      </div>
      <button type="button" className={btn} onClick={() => set(value + step)} disabled={value >= max} aria-label={`Increase ${label}`}>
        <Plus className="size-4" strokeWidth={2} />
      </button>
    </div>
  );
}

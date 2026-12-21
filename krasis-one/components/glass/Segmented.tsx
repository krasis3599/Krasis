"use client";

import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { useCallback, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { haptic } from "@/lib/haptics";
import { useIsReducedMotion } from "@/lib/hooks/useReducedMotion";

export type SegmentOption<V extends string> = { value: V; label: ReactNode; icon?: ReactNode; ariaLabel?: string };

/**
 * Segmented control with a glass "droplet" indicator. The leading edge springs stiffly and the
 * trailing edge lags, so the droplet stretches toward its target and snaps back into shape.
 */
export function Segmented<V extends string>({
  options,
  value,
  onChange,
  size = "md",
  className,
  ariaLabel,
  fullWidth,
}: {
  options: SegmentOption<V>[];
  value: V;
  onChange: (v: V) => void;
  size?: "sm" | "md";
  className?: string;
  ariaLabel: string;
  fullWidth?: boolean;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const left = useMotionValue(0);
  const right = useMotionValue(0);
  const width = useTransform(() => Math.max(0, right.get() - left.get()));
  const reduced = useIsReducedMotion();
  const first = useRef(true);
  const prevIndex = useRef(-1);

  const index = Math.max(0, options.findIndex((o) => o.value === value));

  const place = useCallback(() => {
    const el = itemRefs.current[index];
    const root = rootRef.current;
    if (!el || !root) return;
    const l = el.offsetLeft;
    const r = l + el.offsetWidth;
    if (first.current || reduced) {
      left.jump(l);
      right.jump(r);
      first.current = false;
      prevIndex.current = index;
      return;
    }
    const movingRight = index > prevIndex.current;
    const lead = { type: "spring" as const, stiffness: 700, damping: 38, mass: 0.6 };
    const trail = { type: "spring" as const, stiffness: 260, damping: 24, mass: 0.9 };
    animate(left, l, movingRight ? trail : lead);
    animate(right, r, movingRight ? lead : trail);
    prevIndex.current = index;
  }, [index, left, right, reduced]);

  useLayoutEffect(() => {
    place();
  }, [place]);

  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => {
      const el = itemRefs.current[index];
      if (!el) return;
      left.jump(el.offsetLeft);
      right.jump(el.offsetLeft + el.offsetWidth);
    });
    if (rootRef.current) ro.observe(rootRef.current);
    return () => ro.disconnect();
  }, [index, left, right]);

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const next = (index + dir + options.length) % options.length;
    const opt = options[next];
    if (!opt) return;
    onChange(opt.value);
    itemRefs.current[next]?.focus();
  }

  const h = size === "sm" ? "h-8 text-13" : "h-10 text-15";

  return (
    <div
      ref={rootRef}
      role="radiogroup"
      aria-label={ariaLabel}
      onKeyDown={onKey}
      className={cn("glass relative flex items-center p-1", fullWidth ? "w-full" : "inline-flex", className)}
      data-variant="thin"
      data-shape="pill"
      style={{ "--g-radius": "999px" } as never}
    >
      <motion.div
        aria-hidden="true"
        className="glass pointer-events-none absolute inset-y-1"
        data-variant="clear"
        data-shape="pill"
        style={{ left, width, "--g-radius": "999px", "--g-tint": "rgb(var(--k1-fg) / 0.13)", "--g-tint-2": "rgb(var(--k1-fg) / 0.06)" } as never}
      />
      {options.map((o, i) => {
        const selected = i === index;
        return (
          <button
            key={o.value}
            ref={(el) => {
              itemRefs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={o.ariaLabel}
            tabIndex={selected ? 0 : -1}
            onClick={() => {
              if (!selected) {
                haptic(4);
                onChange(o.value);
              }
            }}
            className={cn(
              "relative z-[3] inline-flex select-none items-center justify-center gap-1.5 rounded-full px-4 font-semibold whitespace-nowrap outline-none transition-colors duration-200",
              "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent",
              h,
              fullWidth && "flex-1",
              selected ? "text-ink" : "text-ink-2 hover:text-ink",
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

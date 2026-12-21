"use client";

import { useCallback, useEffect, useId, useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";
import { haptic } from "@/lib/haptics";

const ITEM = 36;
const VISIBLE = 5;

/** One scroll-snapped wheel column with 3D falloff. */
export function WheelColumn<V extends string | number>({
  options,
  value,
  onChange,
  label,
  format = (v) => String(v),
  className,
}: {
  options: V[];
  value: V;
  onChange: (v: V) => void;
  label: string;
  format?: (v: V) => string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const idx = Math.max(0, options.indexOf(value));
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastIdx = useRef(idx);

  const paint = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const center = el.scrollTop + (ITEM * VISIBLE) / 2;
    for (const child of Array.from(el.children) as HTMLElement[]) {
      const mid = child.offsetTop + ITEM / 2;
      const d = (mid - center) / ITEM; // items away from centre
      const clamped = Math.max(-2.6, Math.min(2.6, d));
      child.style.transform = `rotateX(${clamped * -20}deg) translateZ(${-Math.abs(clamped) * 6}px)`;
      child.style.opacity = String(Math.max(0.15, 1 - Math.abs(clamped) * 0.32));
    }
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.scrollTop = idx * ITEM;
    paint();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (Math.round(el.scrollTop / ITEM) !== idx) el.scrollTo({ top: idx * ITEM, behavior: "smooth" });
  }, [idx]);

  function onScroll() {
    paint();
    const el = ref.current;
    if (!el) return;
    const i = Math.round(el.scrollTop / ITEM);
    if (i !== lastIdx.current) {
      lastIdx.current = i;
      haptic(3);
    }
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const o = options[Math.max(0, Math.min(options.length - 1, i))];
      if (o !== undefined && o !== value) onChange(o);
    }, 90);
  }

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const dir = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    const o = options[Math.max(0, Math.min(options.length - 1, idx + dir))];
    if (o !== undefined) onChange(o);
  }

  return (
    <div
      ref={ref}
      role="listbox"
      tabIndex={0}
      aria-label={label}
      aria-activedescendant={`${id}-${idx}`}
      onScroll={onScroll}
      onKeyDown={onKey}
      className={cn(
        "relative snap-y snap-mandatory overflow-y-scroll overscroll-contain outline-none [perspective:400px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        "focus-visible:rounded-xl focus-visible:outline-2 focus-visible:outline-accent",
        className,
      )}
      style={{ height: ITEM * VISIBLE, paddingBlock: ITEM * 2, maskImage: "linear-gradient(transparent, #000 30%, #000 70%, transparent)" }}
    >
      {options.map((o, i) => (
        <div
          key={String(o)}
          id={`${id}-${i}`}
          role="option"
          aria-selected={i === idx}
          onClick={() => onChange(o)}
          className={cn("k1-num flex snap-center items-center justify-center text-20 will-change-transform", i === idx ? "font-semibold text-ink" : "text-ink-2")}
          style={{ height: ITEM }}
        >
          {format(o)}
        </div>
      ))}
    </div>
  );
}

/** Wheel-style picker: several columns over a shared glass selection band. */
export function WheelPicker({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("relative flex items-stretch justify-center gap-1 px-3", className)}>
      <div
        className="glass pointer-events-none absolute inset-x-2 top-1/2 h-9 -translate-y-1/2"
        data-variant="clear"
        aria-hidden="true"
        style={{ "--g-radius": "12px", "--g-tint": "rgb(var(--k1-fg) / 0.08)" } as never}
      />
      {children}
    </div>
  );
}

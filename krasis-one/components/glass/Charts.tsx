"use client";

import { motion } from "motion/react";
import { useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";

/**
 * One-series terracotta line on dark glass: 1.75px line that draws on enter, ≤12% area fill,
 * recessive grid, crosshair + small glass tooltip on hover/focus. No legend (single series).
 */
export function LineChart({
  data,
  labels,
  format,
  height = 120,
  label,
  className,
}: {
  data: number[];
  labels: string[];
  format: (v: number) => string;
  height?: number;
  label: string;
  className?: string;
}) {
  const id = useId();
  const ref = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const W = 600;
  const H = height;
  const pad = { t: 10, b: 18, l: 0, r: 0 };
  const min = Math.min(...data) * 0.85;
  const max = Math.max(...data) * 1.05;
  const x = (i: number) => pad.l + (i / (data.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b);
  const pts = data.map((v, i) => [x(i), y(v)] as const);
  // Smooth monotone-ish curve
  const line = pts.reduce((d, [px, py], i) => {
    if (i === 0) return `M${px},${py}`;
    const [qx, qy] = pts[i - 1]!;
    const cx = (qx + px) / 2;
    return `${d} C${cx},${qy} ${cx},${py} ${px},${py}`;
  }, "");
  const area = `${line} L${x(data.length - 1)},${H - pad.b} L${x(0)},${H - pad.b} Z`;

  const onMove = (clientX: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    const i = Math.round(((clientX - r.left) / r.width) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };
  const h = hover ?? null;

  return (
    <div className={cn("relative", className)}>
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="block h-auto w-full touch-none outline-none"
        style={{ height }}
        role="img"
        aria-label={`${label}. ${labels[0]}: ${format(data[0]!)}; ${labels[labels.length - 1]}: ${format(data[data.length - 1]!)}.`}
        tabIndex={0}
        onPointerMove={(e) => onMove(e.clientX)}
        onPointerLeave={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") setHover((v) => Math.min(data.length - 1, (v ?? -1) + 1));
          if (e.key === "ArrowLeft") setHover((v) => Math.max(0, (v ?? data.length) - 1));
        }}
        onBlur={() => setHover(null)}
      >
        <defs>
          <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--k1-accent)" stopOpacity="0.12" />
            <stop offset="1" stopColor="var(--k1-accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((g) => (
          <line key={g} x1={0} x2={W} y1={pad.t + g * (H - pad.t - pad.b)} y2={pad.t + g * (H - pad.t - pad.b)} style={{ stroke: "rgb(var(--k1-fg) / 0.06)" }} strokeWidth={1} vectorEffect="non-scaling-stroke" />
        ))}
        <line x1={0} x2={W} y1={H - pad.b} y2={H - pad.b} style={{ stroke: "rgb(var(--k1-fg) / 0.12)" }} strokeWidth={1} vectorEffect="non-scaling-stroke" />
        <motion.path d={area} fill={`url(#${id}-fill)`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.3 }} />
        {/* Drawn on by revealing it left to right. (Animating pathLength breaks with
            non-scaling-stroke: Chrome measures the dash in the wrong space and leaves a gap.) */}
        <clipPath id={`${id}-reveal`}>
          <motion.rect x={0} y={0} height={H} initial={{ width: 0 }} animate={{ width: W + 4 }} transition={{ type: "spring", stiffness: 40, damping: 16 }} />
        </clipPath>
        <path d={line} fill="none" stroke="var(--k1-accent)" strokeWidth={1.75} strokeLinecap="round" vectorEffect="non-scaling-stroke" clipPath={`url(#${id}-reveal)`} />
        {h !== null && <line x1={x(h)} x2={x(h)} y1={pad.t} y2={H - pad.b} style={{ stroke: "rgb(var(--k1-fg) / 0.28)" }} strokeWidth={1} vectorEffect="non-scaling-stroke" />}
      </svg>
      {/* end marker + hover marker as HTML so they stay round under preserveAspectRatio=none */}
      {[h ?? data.length - 1].map((i) => (
        <span
          key="m"
          className="pointer-events-none absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-[var(--k1-canvas-3)]"
          style={{ left: `${(x(i) / W) * 100}%`, top: y(data[i]!) }}
        />
      ))}
      <div className="pointer-events-none mt-1 flex justify-between text-11 text-ink-3">
        <span>{labels[0]}</span>
        <span>{labels[labels.length - 1]}</span>
      </div>
      {h !== null && (
        <div
          className="glass pointer-events-none absolute z-10 -translate-x-1/2 px-2 py-1 text-12 whitespace-nowrap"
          data-variant="popover"
          style={{ left: `${Math.min(88, Math.max(12, (x(h) / W) * 100))}%`, top: Math.max(0, y(data[h]!) - 44), ["--g-radius" as string]: "8px" }}
        >
          <span className="text-ink-3">{labels[h]}</span> <span className="k1-num font-medium text-ink">{format(data[h]!)}</span>
        </div>
      )}
    </div>
  );
}

/**
 * Thin bars with rounded data-ends anchored to the baseline; last bar emphasised; per-bar hover tooltip.
 * With `onSelect`, every bar is a button (tap or Enter opens that bar's detail).
 */
export function BarChart({
  data,
  format,
  height = 96,
  label,
  highlightLast = true,
  onSelect,
  selectHint = "show detail",
  className,
}: {
  data: { label: string; value: number; tip?: string }[];
  format: (v: number) => string;
  height?: number;
  label: string;
  highlightLast?: boolean;
  onSelect?: (index: number) => void;
  selectHint?: string;
  className?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...data.map((d) => d.value));
  return (
    <div className={cn("relative", className)} role={onSelect ? "group" : "img"} aria-label={onSelect ? label : `${label}. ${data.map((d) => `${d.label} ${format(d.value)}`).join(", ")}.`}>
      <div className="flex items-end gap-[2px]" style={{ height }}>
        {data.map((d, i) => {
          const emph = highlightLast && i === data.length - 1;
          return (
            <div
              key={d.label}
              className={cn("relative flex h-full flex-1 items-end", onSelect && "cursor-pointer rounded-[6px] outline-none focus-visible:outline-2 focus-visible:outline-accent")}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
              {...(onSelect
                ? {
                    role: "button",
                    tabIndex: 0,
                    "aria-label": `${d.tip ?? d.label}: ${format(d.value)}, ${selectHint}`,
                    onClick: () => onSelect(i),
                    onFocus: () => setHover(i),
                    onBlur: () => setHover(null),
                    onKeyDown: (e: React.KeyboardEvent) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelect(i);
                      }
                    },
                  }
                : {})}
            >
              <motion.div
                className={cn("mx-auto w-[64%] rounded-t-[4px]", emph ? "bg-accent" : hover === i ? "bg-white/[0.42]" : "bg-white/[0.22]")}
                initial={{ height: 0 }}
                animate={{ height: `${(d.value / max) * 100}%` }}
                transition={{ type: "spring", stiffness: 200, damping: 26, delay: i * 0.04 }}
              />
              {hover === i && (
                <div className="glass pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 -translate-x-1/2 px-2 py-1 text-12 whitespace-nowrap" data-variant="popover" style={{ ["--g-radius" as string]: "8px" }}>
                  <span className="text-ink-3">{d.tip ?? d.label}</span> <span className="k1-num font-medium text-ink">{format(d.value)}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex gap-[2px] border-t border-white/[0.12] pt-1">
        {data.map((d) => (
          <span key={d.label} className="flex-1 text-center text-11 text-ink-3">
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
}

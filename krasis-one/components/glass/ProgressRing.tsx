"use client";

import { motion, useInView } from "motion/react";
import { useId, useRef, type ReactNode } from "react";
import type { Tone } from "./Chip";

const strokes: Record<Tone, [string, string]> = {
  accent: ["#f8b49b", "#f2683c"],
  success: ["#cfe3d2", "#a3c9a9"],
  warning: ["#f8dc9e", "#e3a93f"],
  danger: ["#f3c3b9", "#e38a79"],
  info: ["#c3e1f9", "#6aaee6"],
  neutral: ["rgb(var(--k1-fg))", "#9aa0ad"],
};

export function ProgressRing({
  value,
  size = 72,
  stroke = 7,
  tone = "accent",
  label,
  children,
}: {
  /** 0–1 */
  value: number;
  size?: number;
  stroke?: number;
  tone?: Tone;
  label: string;
  children?: ReactNode;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const inView = useInView(ref, { once: true });
  const id = useId();
  const r = (size - stroke) / 2;
  const v = Math.max(0, Math.min(1, value));
  const [a, b] = strokes[tone];
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)}>
      <svg ref={ref} width={size} height={size} className="-rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: a }} />
            <stop offset="1" style={{ stopColor: b }} />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" style={{ stroke: "rgb(var(--k1-fg) / 0.08)" }} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${id})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: inView ? v : 0 }}
          transition={{ type: "spring", stiffness: 60, damping: 16 }}
          style={{ filter: `drop-shadow(0 0 6px ${b}66)` }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-center">{children}</div>
    </div>
  );
}

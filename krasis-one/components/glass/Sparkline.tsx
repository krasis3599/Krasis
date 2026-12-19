"use client";

import { motion, useInView } from "motion/react";
import { useId, useRef } from "react";

/** Catmull-Rom → cubic Bézier path through points. */
function smoothPath(pts: [number, number][]): string {
  if (pts.length < 2) return "";
  let d = `M ${pts[0]![0]} ${pts[0]![1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2[0]} ${p2[1]}`;
  }
  return d;
}

export function Sparkline({
  data,
  width = 160,
  height = 48,
  color = "#f2683c",
  label,
  className,
}: {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
  label: string;
  className?: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const inView = useInView(ref, { once: true });
  const id = useId();
  const min = Math.min(...data);
  const max = Math.max(...data);
  const pad = 4;
  const pts: [number, number][] = data.map((v, i) => [
    pad + (i / Math.max(1, data.length - 1)) * (width - pad * 2),
    pad + (1 - (v - min) / Math.max(1e-9, max - min)) * (height - pad * 2),
  ]);
  const line = smoothPath(pts);
  const last = pts[pts.length - 1] ?? [0, 0];
  const area = `${line} L ${last[0]} ${height} L ${pts[0]?.[0] ?? 0} ${height} Z`;
  return (
    <svg ref={ref} viewBox={`0 0 ${width} ${height}`} width="100%" height={height} preserveAspectRatio="none" className={className} role="img" aria-label={label}>
      <defs>
        <linearGradient id={`${id}-a`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.32" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <motion.path d={area} fill={`url(#${id}-a)`} initial={{ opacity: 0 }} animate={{ opacity: inView ? 1 : 0 }} transition={{ duration: 0.8, delay: 0.3 }} />
      <motion.path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: inView ? 1 : 0 }}
        transition={{ type: "spring", stiffness: 40, damping: 16 }}
      />
      <motion.circle cx={last[0]} cy={last[1]} r={3.5} fill={color} initial={{ scale: 0 }} animate={{ scale: inView ? 1 : 0 }} transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.7 }} style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
    </svg>
  );
}

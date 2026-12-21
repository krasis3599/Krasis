"use client";

import { BASE } from "@/lib/base";
import { motion } from "motion/react";
import { BookOpen, Calculator, Image as ImageIcon, MapPin, PenLine, Search, Send, Sparkles, Users, type LucideIcon } from "lucide-react";
import type { Step } from "@/lib/agent-sim/types";
import { cn } from "@/lib/cn";

function iconFor(label: string): LucideIcon {
  const l = label.toLowerCase();
  if (/read|look|check/.test(l)) return BookOpen;
  if (/find|search|slow|compar/.test(l)) return Search;
  if (/pick|choos|regular|people|audience|customer/.test(l)) return Users;
  if (/writ|draft|repl/.test(l)) return PenLine;
  if (/estimat|cost|cap|budget/.test(l)) return Calculator;
  if (/circle|km|map|area/.test(l)) return MapPin;
  if (/photo|creative|style|design/.test(l)) return ImageIcon;
  if (/send|post|publish|updat/.test(l)) return Send;
  return Sparkles;
}

/**
 * Node graph of an agent run: Krasis One at the root, one small glass node per sub-task,
 * curved hairline connectors. The active path is terracotta; finished paths are quiet white.
 */
export function AgentGraph({ steps, running, className, compact }: { steps: Step[]; running?: boolean; className?: string; compact?: boolean }) {
  const n = steps.length;
  if (!n) return null;
  const W = compact ? 420 : 520;
  const rowH = compact ? 34 : 42;
  const H = Math.max(n * rowH, 80);
  const root = { x: 34, y: H / 2 };
  const nodeX = compact ? 150 : 180;
  const current = steps.findIndex((s) => !s.done);

  return (
    <div className={cn("relative", className)} style={{ width: "100%", maxWidth: W }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden="true" preserveAspectRatio="xMinYMid meet">
        {steps.map((s, i) => {
          const y = rowH / 2 + i * rowH;
          const d = `M ${root.x + 14} ${root.y} C ${root.x + 70} ${root.y}, ${nodeX - 70} ${y}, ${nodeX - 12} ${y}`;
          const active = running && i === current;
          return (
            <g key={s.label}>
              <path d={d} fill="none" style={{ stroke: "rgb(var(--k1-fg) / 0.1)" }} strokeWidth={1} />
              <motion.path
                d={d}
                fill="none"
                style={{ stroke: active ? "var(--k1-accent)" : "rgb(var(--k1-fg) / 0.42)" }}
                strokeWidth={active ? 1.5 : 1}
                initial={{ pathLength: 0 }}
                animate={{ pathLength: s.done || active ? 1 : 0 }}
                transition={{ type: "spring", stiffness: 120, damping: 24 }}
              />
            </g>
          );
        })}
      </svg>
      <div className="relative" style={{ height: H }}>
        <span className="absolute grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center overflow-hidden rounded-[8px]" style={{ left: `${(root.x / W) * 100}%`, top: root.y }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${BASE}/brand/krasis-one-icon-dark.svg`} alt="" className="size-7" />
        </span>
        {steps.map((s, i) => {
          const Icon = iconFor(s.label);
          const active = running && i === current;
          return (
            <motion.div
              key={s.label}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: s.done || active ? 1 : 0.45, x: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30, delay: i * 0.04 }}
              className="absolute flex -translate-y-1/2 items-center gap-2"
              style={{ left: `${((nodeX - 12) / W) * 100}%`, top: rowH / 2 + i * rowH }}
            >
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full bg-[var(--k1-tile)] shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.14),inset_0_1px_0_rgb(var(--k1-fg)/0.16)]",
                  active && "shadow-[inset_0_0_0_1px_var(--k1-accent)]",
                )}
              >
                <Icon className={cn("size-3", active ? "text-accent-text" : s.done ? "text-ink" : "text-ink-3")} strokeWidth={1.7} />
              </span>
              <span className={cn("text-12 whitespace-nowrap", active ? "text-ink" : s.done ? "text-ink-2" : "text-ink-3")}>{s.label}</span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/motion";

/** Solid content card. Glass is for controls; content sits on surfaces. */
export function Card({ children, className, as: As = "section", ...rest }: { children?: ReactNode; className?: string; as?: "section" | "div" | "article" } & React.HTMLAttributes<HTMLElement>) {
  return (
    <As className={cn("k1-surface p-4", className)} {...rest}>
      {children}
    </As>
  );
}

export function CardHead({ title, meta, action }: { title: ReactNode; meta?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="k1-title text-13 text-ink">{title}</h2>
        {meta && <p className="mt-0.5 text-12 text-ink-3">{meta}</p>}
      </div>
      {action}
    </div>
  );
}

/** Page container: clears the floating glass bars on every breakpoint. */
export function Page({ children, className, wide }: { children: ReactNode; className?: string; wide?: boolean }) {
  return <div className={cn("mx-auto w-full px-4 pt-[max(16px,env(safe-area-inset-top))] pb-44 sm:px-6 lg:px-6 lg:pt-5 lg:pb-8", wide ? "max-w-[1400px]" : "max-w-[1240px]", className)}>{children}</div>;
}

/** Screen header: italic-serif title (echoing the logo's "Kra") with a small label above and actions on the right. */
export function ScreenHeader({ label, title, actions, sub }: { label?: ReactNode; title: ReactNode; actions?: ReactNode; sub?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {label && <p className="k1-label" suppressHydrationWarning>{label}</p>}
        <h1 className="k1-serif mt-1 text-32 leading-none text-ink sm:text-44">{title}</h1>
        {sub && <p className="mt-2 text-13 text-ink-2">{sub}</p>}
      </div>
      {actions && <div className="flex items-center gap-1.5">{actions}</div>}
    </header>
  );
}

export function Reveal({ children, i = 0, className }: { children: ReactNode; i?: number; className?: string }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring.soft, delay: 0.04 * i }}>
      {children}
    </motion.div>
  );
}

export function ago(mins: number): string {
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

/** "19:30" → "7:30 pm" */
export function time12(hhmm: string): string {
  const [h = 0, m = 0] = hhmm.split(":").map(Number);
  const ap = h >= 12 ? "pm" : "am";
  const hh = h % 12 || 12;
  return m ? `${hh}:${String(m).padStart(2, "0")} ${ap}` : `${hh} ${ap}`;
}

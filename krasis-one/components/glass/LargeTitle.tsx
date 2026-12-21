"use client";

import { motion, useScroll, useTransform } from "motion/react";
import type { ReactNode, RefObject } from "react";
import { cn } from "@/lib/cn";

/**
 * Large title that collapses into a compact inline title inside a glass toolbar on scroll.
 * Pass the scroll container (defaults to the window).
 */
export function LargeTitle({
  title,
  subtitle,
  actions,
  scrollContainer,
  className,
  compactSize,
}: {
  /** Use the smaller display size (e.g. inside a phone frame). */
  compactSize?: boolean;
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  scrollContainer?: RefObject<HTMLElement | null>;
  className?: string;
}) {
  const { scrollY } = useScroll(scrollContainer ? { container: scrollContainer } : undefined);
  const bigOpacity = useTransform(scrollY, [0, 56], [1, 0]);
  const bigScale = useTransform(scrollY, [-80, 0, 56], [1.08, 1, 0.94]);
  const bigY = useTransform(scrollY, [0, 56], [0, -8]);
  const smallOpacity = useTransform(scrollY, [40, 68], [0, 1]);
  const barOpacity = useTransform(scrollY, [24, 64], [0, 1]);

  return (
    <>
      <div className={cn("sticky top-0 z-30 h-14", className)}>
        <motion.div
          className="glass absolute inset-0 rounded-none"
          data-variant="regular"
          aria-hidden="true"
          style={{ opacity: barOpacity, "--g-radius": "0px", boxShadow: "inset 0 -1px 0 rgb(var(--k1-fg) / 0.07)" } as never}
        />
        <div className="relative z-[3] flex h-full items-center justify-between gap-3 px-5">
          <span className="w-10" />
          <motion.span style={{ opacity: smallOpacity }} className="k1-title truncate text-17 text-ink" aria-hidden="true">
            {title}
          </motion.span>
          <div className="flex min-w-10 justify-end gap-2">{actions}</div>
        </div>
      </div>
      <motion.header style={{ opacity: bigOpacity, scale: bigScale, y: bigY, transformOrigin: "left center" }} className="px-5 pt-1 pb-5">
        <h1 className={cn("k1-display text-ink", compactSize ? "text-32" : "text-32 sm:text-44")}>{title}</h1>
        {subtitle && <div className="mt-1 text-15 text-ink-2">{subtitle}</div>}
      </motion.header>
    </>
  );
}

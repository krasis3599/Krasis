"use client";

import { animate, motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { haptic } from "@/lib/haptics";
import { spring } from "@/lib/motion";

export type SwipeAction = { label: string; icon: ReactNode; tone: "success" | "danger" | "neutral" | "accent"; onTrigger: () => void };

const toneBg = {
  success: "bg-[#4f7a58]",
  danger: "bg-[#9a4a3c]",
  neutral: "bg-[#3d3f46]",
  accent: "bg-accent-600",
};

/**
 * List row with swipe actions: swipe right for the leading action (e.g. Approve), left for the
 * trailing one (e.g. Archive). Keyboard users get the same actions as buttons on focus.
 */
export function SwipeRow({ children, leading, trailing, className }: { children: ReactNode; leading?: SwipeAction; trailing?: SwipeAction; className?: string }) {
  const x = useMotionValue(0);
  const rowRef = useRef<HTMLDivElement>(null);
  const armed = useRef<"l" | "t" | null>(null);
  const leadScale = useTransform(x, [0, 90], [0.5, 1]);
  const trailScale = useTransform(x, [-90, 0], [1, 0.5]);
  const leadOpacity = useTransform(x, [0, 40], [0, 1]);
  const trailOpacity = useTransform(x, [-40, 0], [1, 0]);

  function threshold() {
    return (rowRef.current?.offsetWidth ?? 320) * 0.38;
  }

  function onDrag() {
    const t = threshold();
    const v = x.get();
    const now = v > t ? "l" : v < -t ? "t" : null;
    if (now && now !== armed.current) haptic(6);
    armed.current = now;
  }

  function onDragEnd(_: unknown, info: PanInfo) {
    const t = threshold();
    const v = x.get() + info.velocity.x * 0.1;
    const w = rowRef.current?.offsetWidth ?? 320;
    if (leading && v > t) {
      animate(x, w, spring.soft).then(() => {
        leading.onTrigger();
        x.set(0);
      });
    } else if (trailing && v < -t) {
      animate(x, -w, spring.soft).then(() => {
        trailing.onTrigger();
        x.set(0);
      });
    } else animate(x, 0, spring.snappy);
    armed.current = null;
  }

  return (
    <div ref={rowRef} className={cn("group relative overflow-hidden rounded-[18px]", className)}>
      {leading && (
        <motion.div className={cn("absolute inset-0 flex items-center pl-6 text-paper", toneBg[leading.tone])} style={{ opacity: leadOpacity }} aria-hidden="true">
          <motion.span style={{ scale: leadScale }} className="inline-flex items-center gap-2 font-semibold [&>svg]:size-5">
            {leading.icon}
            {leading.label}
          </motion.span>
        </motion.div>
      )}
      {trailing && (
        <motion.div className={cn("absolute inset-0 flex items-center justify-end pr-6 text-paper", toneBg[trailing.tone])} style={{ opacity: trailOpacity }} aria-hidden="true">
          <motion.span style={{ scale: trailScale }} className="inline-flex items-center gap-2 font-semibold [&>svg]:size-5">
            {trailing.label}
            {trailing.icon}
          </motion.span>
        </motion.div>
      )}
      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: trailing ? -9999 : 0, right: leading ? 9999 : 0 }}
        dragElastic={0.12}
        dragMomentum={false}
        onDrag={onDrag}
        onDragEnd={onDragEnd}
        style={{ x, touchAction: "pan-y" }}
        className="relative bg-[rgb(24_24_27)]"
      >
        {children}
      </motion.div>
      <div className="absolute top-1/2 right-3 z-10 flex -translate-y-1/2 gap-2 opacity-0 focus-within:opacity-100">
        {leading && (
          <button type="button" onClick={leading.onTrigger} className="rounded-full bg-success-tint px-3 py-1.5 text-13 font-semibold text-success outline-none focus-visible:outline-2 focus-visible:outline-accent">
            {leading.label}
          </button>
        )}
        {trailing && (
          <button type="button" onClick={trailing.onTrigger} className="rounded-full bg-white/10 px-3 py-1.5 text-13 font-semibold text-ink outline-none focus-visible:outline-2 focus-visible:outline-accent">
            {trailing.label}
          </button>
        )}
      </div>
    </div>
  );
}

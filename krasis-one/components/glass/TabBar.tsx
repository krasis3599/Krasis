"use client";

import { LayoutGroup, motion, useMotionValueEvent, useScroll } from "motion/react";
import { useId, useState, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/cn";
import { haptic } from "@/lib/haptics";
import { spring } from "@/lib/motion";

export type TabItem<V extends string> = { value: V; label: string; icon: ReactNode; badge?: number };

/**
 * Floating glass tab bar, detached from the screen edges. Shrinks into a compact capsule while
 * scrolling down, expands on the way back up. The active item sits in a glass droplet.
 */
export function TabBar<V extends string>({
  items,
  value,
  onChange,
  scrollContainer,
  position = "fixed",
  className,
}: {
  items: TabItem<V>[];
  value: V;
  onChange: (v: V) => void;
  scrollContainer?: RefObject<HTMLElement | null>;
  position?: "fixed" | "absolute";
  className?: string;
}) {
  const [compact, setCompact] = useState(false);
  const { scrollY } = useScroll(scrollContainer ? { container: scrollContainer } : undefined);
  const groupId = useId();
  useMotionValueEvent(scrollY, "change", (y) => {
    const prev = scrollY.getPrevious() ?? 0;
    if (y > 60 && y > prev + 2) setCompact(true);
    else if (y < prev - 2 || y < 20) setCompact(false);
  });

  return (
    <nav
      aria-label="Primary"
      className={cn(position, "inset-x-0 bottom-[max(14px,env(safe-area-inset-bottom))] z-40 flex justify-center px-4", className)}
    >
      <LayoutGroup id={groupId}>
        <motion.div
          layout
          transition={spring.soft}
          className="glass flex items-center p-1.5"
          data-variant="thick"
          data-shape="pill"
          style={{ "--g-radius": "999px", borderRadius: 999 } as never}
        >
          {items.map((it) => {
            const active = it.value === value;
            return (
              <motion.button
                key={it.value}
                layout
                type="button"
                aria-current={active ? "page" : undefined}
                aria-label={it.label}
                onClick={() => {
                  if (!active) haptic(4);
                  onChange(it.value);
                }}
                whileTap={{ scale: 0.9 }}
                transition={spring.snappy}
                className={cn(
                  "relative flex flex-col items-center justify-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent",
                  compact ? "h-11 w-12" : "h-[54px] w-[68px]",
                  active ? "text-accent" : "text-ink-2 hover:text-ink",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="tab-droplet"
                    className="glass absolute inset-0"
                    data-variant="clear"
                    data-shape="pill"
                    style={{ "--g-radius": "999px", borderRadius: 999, "--g-tint": "rgb(var(--k1-fg) / 0.12)", "--g-tint-2": "rgb(var(--k1-fg) / 0.05)" } as never}
                    transition={spring.liquid}
                  />
                )}
                <span className="relative z-[3] [&>svg]:size-[22px] [&>svg]:stroke-[1.75]">{it.icon}</span>
                <motion.span
                  layout="position"
                  className={cn("relative z-[3] text-[10.5px] font-semibold tracking-tight", compact && "sr-only")}
                >
                  {it.label}
                </motion.span>
                {!!it.badge && (
                  <span className="absolute top-1 right-2.5 z-[3] min-w-4 rounded-full bg-accent px-1 text-center text-[10px] leading-4 font-bold text-accent-ink">
                    {it.badge}
                  </span>
                )}
              </motion.button>
            );
          })}
        </motion.div>
      </LayoutGroup>
    </nav>
  );
}

"use client";

import * as CM from "@radix-ui/react-context-menu";
import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";
import { haptic } from "@/lib/haptics";
import { useMounted } from "@/lib/hooks/useMounted";

export type MenuItem = { label: string; icon?: ReactNode; onSelect?: () => void; destructive?: boolean; shortcut?: string } | "separator";

/**
 * Long-press (touch) or right-click (desktop) menu. While open, the rest of the world blurs
 * and the pressed element lifts above it, like the system menus it is inspired by.
 */
export function ContextMenu({ children, items, className }: { children: ReactNode; items: MenuItem[]; className?: string }) {
  const [open, setOpen] = useState(false);
  const mounted = useMounted();
  return (
    <>
      <CM.Root
        onOpenChange={(o) => {
          if (o) haptic(10);
          setOpen(o);
        }}
      >
        <CM.Trigger asChild>
          <div
            className={cn(
              "relative transition-transform duration-300 [transition-timing-function:var(--k1-ease-spring)] data-[state=open]:z-[61] data-[state=open]:scale-[1.03]",
              className,
            )}
            style={{ WebkitTouchCallout: "none" }}
          >
            {children}
          </div>
        </CM.Trigger>
        <CM.Portal>
          <CM.Content
            collisionPadding={12}
            className="glass k1-pop z-[62] min-w-52 p-1.5 text-15 text-ink outline-none"
            data-variant="thick"
            data-legible=""
            style={{ "--g-radius": "18px" } as never}
          >
            {items.map((it, i) =>
              it === "separator" ? (
                <CM.Separator key={i} className="mx-2 my-1 h-px bg-hairline-2" />
              ) : (
                <CM.Item
                  key={it.label}
                  onSelect={it.onSelect}
                  className={cn(
                    "flex h-10 cursor-default items-center gap-3 rounded-[12px] px-3 outline-none select-none data-[highlighted]:bg-white/[0.09]",
                    it.destructive && "text-danger",
                  )}
                >
                  <span className="flex-1">{it.label}</span>
                  {it.shortcut && <span className="text-12 text-ink-2">{it.shortcut}</span>}
                  {it.icon && <span className="text-ink-2 [&>svg]:size-4">{it.icon}</span>}
                </CM.Item>
              ),
            )}
          </CM.Content>
        </CM.Portal>
      </CM.Root>
      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0 z-[60] bg-canvas/40 backdrop-blur-[10px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
              />
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}

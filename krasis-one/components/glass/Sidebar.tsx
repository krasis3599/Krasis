"use client";

import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/motion";
import { Tooltip } from "./Tooltip";

export type SidebarItem = { value: string; label: string; icon: ReactNode; badge?: number; soon?: boolean };
export type SidebarGroup = { label?: string; items: SidebarItem[] };

/** Desktop glass sidebar; collapses to an icon rail. */
export function Sidebar({
  groups,
  value,
  onChange,
  collapsed,
  onCollapsedChange,
  header,
  footer,
  className,
}: {
  groups: SidebarGroup[];
  value: string;
  onChange: (v: string) => void;
  collapsed: boolean;
  onCollapsedChange: (c: boolean) => void;
  header?: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const gid = useId();
  return (
    <motion.aside
      animate={{ width: collapsed ? 76 : 264 }}
      transition={spring.soft}
      className={cn("glass flex h-full flex-col overflow-hidden py-4", className)}
      data-variant="regular"
      data-lens-strength="0.7"
      style={{ "--g-radius": "28px" } as never}
    >
      <div className={cn("flex items-center gap-2 px-4 pb-4", collapsed && "flex-col")}>
        <div className="min-w-0 flex-1">{header}</div>
        <button
          type="button"
          onClick={() => onCollapsedChange(!collapsed)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="inline-flex size-9 items-center justify-center rounded-full text-ink-2 outline-none hover:bg-white/[0.07] hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
        >
          {collapsed ? <PanelLeftOpen className="size-[18px]" /> : <PanelLeftClose className="size-[18px]" />}
        </button>
      </div>
      <LayoutGroup id={gid}>
        <nav aria-label="Sections" className="min-h-0 flex-1 overflow-y-auto px-3">
          {groups.map((g, gi) => (
            <div key={gi} className="mb-4">
              <AnimatePresence initial={false}>
                {g.label && !collapsed && (
                  <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="k1-eyebrow mb-1.5 px-3">
                    {g.label}
                  </motion.p>
                )}
              </AnimatePresence>
              <ul className="space-y-0.5">
                {g.items.map((it) => {
                  const active = it.value === value;
                  const btn = (
                    <button
                      type="button"
                      disabled={it.soon}
                      onClick={() => onChange(it.value)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex h-10 w-full items-center gap-3 rounded-[12px] px-3 text-15 outline-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent",
                        active ? "text-ink" : "text-ink-2 hover:bg-white/[0.05] hover:text-ink",
                        it.soon && "cursor-default opacity-45 hover:bg-transparent hover:text-ink-2",
                        collapsed && "justify-center px-0",
                      )}
                    >
                      {active && (
                        <motion.span
                          layoutId="side-active"
                          className="absolute inset-0 rounded-[12px] bg-white/[0.08] shadow-[inset_0_1px_0_rgb(var(--k1-fg)/0.08)]"
                          transition={spring.liquid}
                        >
                          <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-full bg-accent shadow-[0_0_10px_var(--k1-accent)]" />
                        </motion.span>
                      )}
                      <span className={cn("relative [&>svg]:size-[19px] [&>svg]:stroke-[1.6]", active && "text-accent")}>{it.icon}</span>
                      {!collapsed && <span className="relative flex-1 truncate text-left">{it.label}</span>}
                      {!collapsed && it.soon && <span className="relative text-[11px] text-ink-3">Soon</span>}
                      {!!it.badge && (
                        <span
                          className={cn(
                            "relative rounded-full bg-accent/90 px-1.5 text-[11px] leading-[18px] font-bold text-accent-ink",
                            collapsed && "absolute top-1 right-2 px-1 text-[9px] leading-[14px]",
                          )}
                        >
                          {it.badge}
                        </span>
                      )}
                    </button>
                  );
                  return <li key={it.value}>{collapsed ? <Tooltip content={it.label} side="right">{btn}</Tooltip> : btn}</li>;
                })}
              </ul>
            </div>
          ))}
        </nav>
      </LayoutGroup>
      {footer && <div className="px-3 pt-3">{footer}</div>}
    </motion.aside>
  );
}

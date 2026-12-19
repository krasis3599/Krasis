"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type Tone = "neutral" | "accent" | "success" | "warning" | "danger" | "info";

const tones: Record<Tone, string> = {
  neutral: "bg-white/[0.07] text-ink-2 ring-white/[0.08]",
  accent: "bg-accent-tint text-accent-text ring-accent/25",
  success: "bg-success-tint text-success ring-success/20",
  warning: "bg-warning-tint text-warning ring-warning/20",
  danger: "bg-danger-tint text-danger ring-danger/20",
  info: "bg-info-tint text-info ring-info/20",
};
const dots: Record<Tone, string> = {
  neutral: "bg-ink-2",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
};

/** Status pill / tag. Static by default; pass onClick for a selectable chip, onRemove for removable. */
export function Chip({
  children,
  tone = "neutral",
  dot,
  icon,
  size = "md",
  selected,
  onClick,
  onRemove,
  className,
}: {
  children: ReactNode;
  tone?: Tone;
  dot?: boolean;
  icon?: ReactNode;
  size?: "sm" | "md";
  selected?: boolean;
  onClick?: () => void;
  onRemove?: () => void;
  className?: string;
}) {
  const cls = cn(
    "inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap ring-1 ring-inset",
    size === "sm" ? "h-6 px-2.5 text-12" : "h-8 px-3 text-13",
    selected ? "bg-accent/90 text-accent-ink ring-accent/50" : tones[tone],
    onClick && "cursor-pointer transition-[transform,background-color] duration-200 [transition-timing-function:var(--k1-ease-spring)] hover:brightness-125 active:scale-95",
    className,
  );
  const inner = (
    <>
      {dot && <span className={cn("size-1.5 rounded-full", selected ? "bg-accent-ink" : dots[tone])} aria-hidden="true" />}
      {icon}
      {children}
      {onRemove && (
        <span
          role="button"
          tabIndex={0}
          aria-label="Remove"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onRemove();
            }
          }}
          className="-mr-1 inline-flex size-4 items-center justify-center rounded-full hover:bg-white/15"
        >
          <X className="size-3" />
        </span>
      )}
    </>
  );
  return onClick ? (
    <button type="button" aria-pressed={selected} onClick={onClick} className={cn(cls, "outline-none focus-visible:outline-2 focus-visible:outline-accent")}>
      {inner}
    </button>
  ) : (
    <span className={cls}>{inner}</span>
  );
}

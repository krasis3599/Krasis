"use client";

import * as RSwitch from "@radix-ui/react-switch";
import { useId } from "react";
import { cn } from "@/lib/cn";
import { haptic } from "@/lib/haptics";

/** iOS-weight switch: accent track when on, glass thumb that stretches while pressed. */
export function Switch({
  checked,
  onCheckedChange,
  label,
  description,
  disabled,
  className,
  hideLabel,
}: {
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
  className?: string;
  hideLabel?: boolean;
}) {
  const id = useId();
  return (
    <div className={cn("flex items-center justify-between gap-4", className)}>
      {!hideLabel && (
        <label htmlFor={id} className="min-w-0 cursor-pointer select-none">
          <span className="block text-13 text-ink">{label}</span>
          {description && <span className="block text-12 text-ink-3">{description}</span>}
        </label>
      )}
      <RSwitch.Root
        id={id}
        checked={checked}
        disabled={disabled}
        aria-label={hideLabel ? label : undefined}
        onCheckedChange={(v) => {
          haptic(5);
          onCheckedChange(v);
        }}
        className={cn(
          "group relative h-[31px] w-[51px] shrink-0 rounded-full outline-none transition-[background-color,box-shadow] duration-300",
          "bg-white/[0.12] shadow-[inset_0_1px_2px_rgb(0_0_0/0.4),inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]",
          "data-[state=checked]:bg-accent",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-40",
        )}
      >
        <RSwitch.Thumb
          className={cn(
            "block h-[27px] w-[27px] translate-x-[2px] rounded-full",
            "bg-[linear-gradient(180deg,rgb(255_255_255/0.98),rgb(236_236_240/0.94))] shadow-[0_3px_8px_rgb(0_0_0/0.35),0_1px_1px_rgb(0_0_0/0.2)]",
            "transition-[transform,width] duration-[380ms] [transition-timing-function:var(--k1-ease-spring)]",
            "group-active:w-[33px] data-[state=checked]:translate-x-[22px] group-active:data-[state=checked]:translate-x-[16px]",
          )}
        />
      </RSwitch.Root>
    </div>
  );
}

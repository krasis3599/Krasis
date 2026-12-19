"use client";

import * as RSlider from "@radix-ui/react-slider";
import { cn } from "@/lib/cn";

/** Glass slider with accent fill and a liquid thumb. */
export function Slider({
  value,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  label,
  format,
  className,
}: {
  value: number;
  onValueChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  format?: (v: number) => string;
  className?: string;
}) {
  return (
    <div className={cn("w-full", className)}>
      <div className="mb-3 flex items-baseline justify-between">
        <span className="text-13 text-ink-2">{label}</span>
        <span className="k1-num text-17 font-semibold text-ink">{format ? format(value) : value}</span>
      </div>
      <RSlider.Root
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(v) => onValueChange(v[0] ?? min)}
        className="relative flex h-7 w-full touch-none select-none items-center"
        aria-label={label}
      >
        <RSlider.Track className="relative h-1.5 grow overflow-hidden rounded-full bg-white/[0.1] shadow-[inset_0_1px_2px_rgb(0_0_0/0.45)]">
          <RSlider.Range className="absolute h-full rounded-full bg-accent" />
        </RSlider.Track>
        <RSlider.Thumb
          className={cn(
            "glass block size-7 rounded-full outline-none",
            "transition-transform duration-300 [transition-timing-function:var(--k1-ease-spring)] active:scale-[1.18]",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          )}
          data-variant="clear"
          data-shape="pill"
          style={{ "--g-radius": "999px", "--g-tint": "rgb(255 255 255 / 0.55)", "--g-tint-2": "rgb(255 255 255 / 0.35)" } as never}
        />
      </RSlider.Root>
    </div>
  );
}

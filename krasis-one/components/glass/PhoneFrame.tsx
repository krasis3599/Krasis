import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Generic glass phone: rounded bezel, capsule camera cut-out, status row, home indicator. */
export function PhoneFrame({ children, time = "7:42", className, screenClassName }: { children: ReactNode; time?: string; className?: string; screenClassName?: string }) {
  return (
    <div
      className={cn(
        "relative w-[340px] shrink-0 rounded-[56px] p-[10px]",
        "bg-[linear-gradient(145deg,rgb(255_255_255/0.22),rgb(255_255_255/0.04)_40%,rgb(255_255_255/0.1))]",
        "shadow-[0_60px_120px_-40px_rgb(0_0_0/0.9),0_0_0_1px_rgb(255_255_255/0.12),inset_0_1px_0_rgb(255_255_255/0.3)]",
        className,
      )}
    >
      <div className={cn("relative h-[700px] overflow-hidden rounded-[46px] bg-canvas", screenClassName)}>
        <div className="pointer-events-none absolute inset-x-0 top-0 z-50 flex h-12 items-center justify-between px-8 text-13 font-semibold text-ink">
          <span className="k1-num">{time}</span>
          <span className="flex items-center gap-1.5" aria-hidden="true">
            <span className="flex items-end gap-[2px]">
              {[4, 6, 8, 10].map((h) => (
                <span key={h} className="w-[3px] rounded-sm bg-ink" style={{ height: h }} />
              ))}
            </span>
            <span className="ml-1 h-[11px] w-[22px] rounded-[3.5px] border border-ink/60 p-[1.5px]">
              <span className="block h-full w-3/4 rounded-[2px] bg-ink" />
            </span>
          </span>
        </div>
        <div className="pointer-events-none absolute top-3 left-1/2 z-50 h-[30px] w-[104px] -translate-x-1/2 rounded-full bg-[#020306]" aria-hidden="true" />
        <div className="relative h-full">{children}</div>
        <div className="pointer-events-none absolute bottom-2 left-1/2 z-50 h-[5px] w-[124px] -translate-x-1/2 rounded-full bg-ink/80" aria-hidden="true" />
      </div>
    </div>
  );
}

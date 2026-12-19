"use client";

import * as RP from "@radix-ui/react-popover";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Popover({
  trigger,
  children,
  side = "bottom",
  align = "center",
  className,
  open,
  onOpenChange,
}: {
  trigger: ReactNode;
  children: ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  className?: string;
  open?: boolean;
  onOpenChange?: (o: boolean) => void;
}) {
  return (
    <RP.Root open={open} onOpenChange={onOpenChange}>
      <RP.Trigger asChild>{trigger}</RP.Trigger>
      <RP.Portal>
        <RP.Content
          side={side}
          align={align}
          sideOffset={8}
          collisionPadding={12}
          className={cn("glass k1-pop z-[1000] w-72 p-3 text-13 text-ink outline-none", className)}
          data-variant="popover"
          data-legible=""
          style={{ "--g-radius": "12px" } as never}
        >
          {children}
        </RP.Content>
      </RP.Portal>
    </RP.Root>
  );
}
export const PopoverClose = RP.Close;

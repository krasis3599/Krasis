"use client";

import * as RT from "@radix-ui/react-tooltip";
import type { ReactNode } from "react";

export const TooltipProvider = ({ children }: { children: ReactNode }) => (
  <RT.Provider delayDuration={350} skipDelayDuration={200}>
    {children}
  </RT.Provider>
);

export function Tooltip({ content, children, side = "top" }: { content: ReactNode; children: ReactNode; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <RT.Root>
      <RT.Trigger asChild>{children}</RT.Trigger>
      <RT.Portal>
        <RT.Content
          side={side}
          sideOffset={8}
          className="glass k1-pop z-[1000] max-w-64 px-2.5 py-1 text-12 text-ink"
          data-variant="popover"
          data-legible=""
          style={{ "--g-radius": "8px" } as never}
        >
          {content}
        </RT.Content>
      </RT.Portal>
    </RT.Root>
  );
}

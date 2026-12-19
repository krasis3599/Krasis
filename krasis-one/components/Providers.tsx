"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { usePrefs } from "@/lib/store/prefs";
import { ToastProvider } from "@/components/glass/Toast";
import { TooltipProvider } from "@/components/glass/Tooltip";

export function Providers({ children }: { children: ReactNode }) {
  const reduce = usePrefs((s) => s.reduceMotion);
  return (
    <MotionConfig reducedMotion={reduce === "on" ? "always" : reduce === "off" ? "never" : "user"}>
      <TooltipProvider>
        <ToastProvider>{children}</ToastProvider>
      </TooltipProvider>
    </MotionConfig>
  );
}

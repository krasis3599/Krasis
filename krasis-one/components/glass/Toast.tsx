"use client";

import { AnimatePresence, motion } from "motion/react";
import { CircleCheck, Info, TriangleAlert, Sparkles } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/motion";

type ToastTone = "success" | "info" | "warning" | "agent";
export type ToastInput = { title: string; detail?: string; tone?: ToastTone; icon?: ReactNode; durationMs?: number };
type ToastItem = ToastInput & { id: number };

const Ctx = createContext<{ show: (t: ToastInput) => void } | null>(null);

export function useToast() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useToast must be used inside <ToastProvider>");
  return c;
}

const toneIcon: Record<ToastTone, ReactNode> = {
  success: <CircleCheck className="size-[18px]" />,
  info: <Info className="size-[18px]" />,
  warning: <TriangleAlert className="size-[18px]" />,
  agent: <Sparkles className="size-[18px]" />,
};
const toneColor: Record<ToastTone, string> = {
  success: "text-success bg-success-tint",
  info: "text-info bg-info-tint",
  warning: "text-warning bg-warning-tint",
  agent: "text-accent bg-accent-tint",
};

/**
 * "Island" toasts: a capsule appears at the top, expands to show status, then folds away.
 * One at a time; queued.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<ToastItem[]>([]);
  const [openId, setOpenId] = useState<number | null>(null);
  const idRef = useRef(0);
  const current = queue[0];

  const show = useCallback((t: ToastInput) => {
    idRef.current += 1;
    setQueue((q) => [...q, { ...t, id: idRef.current }]);
  }, []);

  useEffect(() => {
    if (!current) return;
    const t1 = setTimeout(() => setOpenId(current.id), 140);
    const t2 = setTimeout(() => setOpenId(null), 140 + (current.durationMs ?? 3200));
    const t3 = setTimeout(() => setQueue((q) => q.slice(1)), 140 + (current.durationMs ?? 3200) + 320);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [current]);

  const tone = current?.tone ?? "success";
  const phase: "pill" | "open" = current && openId === current.id ? "open" : "pill";

  const ctx = useMemo(() => ({ show }), [show]);
  return (
    <Ctx.Provider value={ctx}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-[max(10px,env(safe-area-inset-top))] z-[90] flex justify-center" role="status" aria-live="polite">
        <AnimatePresence>
          {current && (
            <motion.div
              key={current.id}
              layout
              initial={{ opacity: 0, scale: 0.6, y: -12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.7, y: -10, filter: "blur(6px)" }}
              transition={spring.liquid}
              style={{ borderRadius: 999 }}
              className={cn(
                "pointer-events-auto flex items-center overflow-hidden bg-[var(--k1-toast)] shadow-[0_18px_50px_-12px_rgb(0_0_0/0.8),inset_0_0_0_1px_rgb(var(--k1-fg)/0.08),inset_0_1px_0_rgb(var(--k1-fg)/0.1)]",
                phase === "pill" ? "h-[36px] w-[124px] justify-center" : "h-[58px] max-w-[calc(100vw-24px)] gap-3 py-2 pr-6 pl-2.5",
              )}
            >
              <AnimatePresence mode="popLayout">
                {phase === "open" ? (
                  <motion.div
                    key="open"
                    className="flex min-w-0 items-center gap-3"
                    initial={{ opacity: 0, filter: "blur(6px)", scale: 0.92 }}
                    animate={{ opacity: 1, filter: "blur(0px)", scale: 1 }}
                    exit={{ opacity: 0, filter: "blur(6px)", scale: 0.92 }}
                    transition={spring.snappy}
                  >
                    <span className={cn("inline-flex size-10 shrink-0 items-center justify-center rounded-full", toneColor[tone])}>{current.icon ?? toneIcon[tone]}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-15 font-semibold text-ink">{current.title}</span>
                      {current.detail && <span className="k1-num block truncate text-13 text-ink-2">{current.detail}</span>}
                    </span>
                  </motion.div>
                ) : (
                  <motion.span key="pill" className={cn("size-2 rounded-full", tone === "agent" ? "bg-accent" : "bg-success")} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}

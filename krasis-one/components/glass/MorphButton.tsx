"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { haptic } from "@/lib/haptics";
import { spring } from "@/lib/motion";

type ApproveState = "idle" | "working" | "done";

/** "Approve" pill that morphs into a check-mark circle. */
export function ApproveButton({
  onApprove,
  label = "Approve",
  doneLabel = "Approved",
  className,
}: {
  onApprove?: () => Promise<void> | void;
  label?: string;
  doneLabel?: string;
  className?: string;
}) {
  const [state, setState] = useState<ApproveState>("idle");
  async function go() {
    if (state !== "idle") return;
    haptic();
    setState("working");
    await Promise.all([onApprove?.(), new Promise((r) => setTimeout(r, 700))]);
    setState("done");
  }
  const done = state === "done";
  return (
    <motion.button
      type="button"
      layout
      onClick={go}
      aria-live="polite"
      aria-label={done ? doneLabel : label}
      whileTap={state === "idle" ? { scaleX: 1.02, scaleY: 0.95 } : undefined}
      transition={spring.liquid}
      data-variant={done ? "regular" : "accent"}
      data-specular=""
      data-shape="pill"
      style={{ "--g-radius": "999px", borderRadius: 999 } as never}
      className={cn(
        "glass relative inline-flex h-11 items-center justify-center overflow-hidden font-semibold outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        done ? "w-11 text-success" : "min-w-[120px] px-6 text-accent-ink",
        state !== "done" && "k1-btn-primary",
        className,
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {state === "idle" && (
          <motion.span key="i" layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.6 }}>
            {label}
          </motion.span>
        )}
        {state === "working" && (
          <motion.span key="w" initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }} transition={spring.snappy}>
            <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
          </motion.span>
        )}
        {done && (
          <motion.span key="d" initial={{ opacity: 0, scale: 0.2, rotate: -30 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={spring.liquid}>
            <Check className="size-5" strokeWidth={2.6} aria-hidden="true" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

type PublishState = "idle" | "publishing" | "live";

/** "Publish" expands into a progress bar, then settles into "Live ●". */
export function PublishButton({
  onPublished,
  durationMs = 2400,
  className,
  labels = { idle: "Publish", publishing: "Publishing…", live: "Live" },
}: {
  onPublished?: () => void;
  durationMs?: number;
  className?: string;
  labels?: { idle: string; publishing: string; live: string };
}) {
  const [state, setState] = useState<PublishState>("idle");
  useEffect(() => {
    if (state !== "publishing") return;
    const t = setTimeout(() => {
      setState("live");
      onPublished?.();
    }, durationMs);
    return () => clearTimeout(t);
  }, [state, durationMs, onPublished]);

  return (
    <motion.button
      type="button"
      layout
      onClick={() => {
        if (state === "idle") {
          haptic();
          setState("publishing");
        } else if (state === "live") setState("idle");
      }}
      aria-live="polite"
      transition={spring.liquid}
      whileTap={state === "idle" ? { scaleX: 1.02, scaleY: 0.95 } : undefined}
      data-variant={state === "idle" ? "accent" : "regular"}
      data-specular=""
      data-shape="pill"
      style={{ "--g-radius": "999px", borderRadius: 999 } as never}
      className={cn(
        "glass relative inline-flex h-11 items-center justify-center overflow-hidden px-6 font-semibold outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        state === "idle" && "k1-btn-primary min-w-[120px] text-accent-ink",
        state === "publishing" && "w-[260px] text-ink",
        state === "live" && "min-w-[104px] text-ink",
        className,
      )}
    >
      {state === "publishing" && (
        <motion.span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 rounded-[inherit] bg-gradient-to-r from-accent-700/60 to-accent/50"
          initial={{ width: "0%" }}
          animate={{ width: "100%" }}
          transition={{ duration: durationMs / 1000, ease: [0.4, 0.05, 0.2, 1] }}
        />
      )}
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={state}
          className="relative inline-flex items-center gap-2"
          initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
          transition={spring.snappy}
        >
          {labels[state]}
          {state === "live" && <span className="k1-live-dot" aria-hidden="true" />}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}

/** Generic two-label morph, e.g. "Take over" → "You're handling this". */
export function ToggleMorphButton({
  on,
  onChange,
  offLabel,
  onLabel,
  className,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  offLabel: string;
  onLabel: string;
  className?: string;
}) {
  return (
    <motion.button
      type="button"
      layout
      aria-pressed={on}
      onClick={() => {
        haptic();
        onChange(!on);
      }}
      whileTap={{ scaleX: 1.02, scaleY: 0.95 }}
      transition={spring.liquid}
      data-variant={on ? "regular" : "accent"}
      data-specular=""
      data-shape="pill"
      style={{ "--g-radius": "999px", borderRadius: 999 } as never}
      className={cn(
        "glass inline-flex h-10 items-center gap-2 px-5 text-15 font-semibold outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        on ? "text-ink" : "k1-btn-primary text-accent-ink",
        className,
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={String(on)}
          className="inline-flex items-center gap-2"
          initial={{ opacity: 0, filter: "blur(4px)", scale: 0.9 }}
          animate={{ opacity: 1, filter: "blur(0px)", scale: 1 }}
          exit={{ opacity: 0, filter: "blur(4px)", scale: 0.9 }}
          transition={spring.snappy}
        >
          {on && <span className="size-2 rounded-full bg-accent shadow-[0_0_10px_var(--k1-accent)]" aria-hidden="true" />}
          {on ? onLabel : offLabel}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}

"use client";

import { CloudOff, RotateCw, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { GlassButton } from "./GlassButton";

export function Skeleton({ className, rounded = "12px" }: { className?: string; rounded?: string }) {
  return <div className={cn("k1-shimmer", className)} style={{ borderRadius: rounded }} aria-hidden="true" />;
}

export function EmptyState({ title, body, action, className }: { title: string; body?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-10 text-center", className)}>
      <h3 className="k1-serif text-32 leading-tight text-ink">{title}</h3>
      {body && <p className="mt-2 max-w-xs text-13 text-ink-2">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "Couldn't load this", body = "Check your connection and try again.", onRetry, className }: { title?: string; body?: string; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cn("flex flex-col items-center px-6 py-10 text-center", className)}>
      <span className="inline-flex size-12 items-center justify-center rounded-full bg-danger-tint text-danger">
        <TriangleAlert className="size-5" />
      </span>
      <h3 className="k1-title mt-4 text-17 text-ink">{title}</h3>
      <p className="mt-1 max-w-xs text-13 text-ink-2">{body}</p>
      {onRetry && (
        <GlassButton className="mt-5" size="sm" onClick={onRetry} leading={<RotateCw className="size-4" />}>
          Try again
        </GlassButton>
      )}
    </div>
  );
}

export function OfflineBanner({ className }: { className?: string }) {
  return (
    <div
      role="status"
      className={cn("glass inline-flex h-9 items-center gap-2 px-4 text-13 font-medium text-warning", className)}
      data-variant="thick"
      data-legible=""
      data-shape="pill"
      style={{ "--g-radius": "999px" } as never}
    >
      <CloudOff className="size-4" /> You&apos;re offline — changes will sync when you&apos;re back.
    </div>
  );
}

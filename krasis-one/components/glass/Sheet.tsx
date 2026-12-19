"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, animate, motion, useDragControls, useMotionValue, type PanInfo } from "motion/react";
import { X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useMediaQuery } from "@/lib/hooks/useMediaQuery";
import { spring } from "@/lib/motion";

/**
 * Mobile: bottom sheet with detents and drag-to-dismiss (drag from the header).
 * Desktop: centred glass modal. One API for both.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  detents = [0.55, 0.92],
  className,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** Fractions of the viewport height the sheet can rest at (mobile). */
  detents?: number[];
  className?: string;
}) {
  const desktop = useMediaQuery("(min-width: 768px)", true);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                className="fixed inset-0 z-50 bg-canvas/55 backdrop-blur-[6px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25 }}
              />
            </Dialog.Overlay>
            {desktop ? (
              <Dialog.Content asChild forceMount>
                <motion.div
                  className={cn(
                    "glass fixed top-1/2 left-1/2 z-50 flex max-h-[85dvh] w-[min(560px,calc(100vw-48px))] flex-col overflow-hidden outline-none",
                    className,
                  )}
                  data-variant="thick"
                  data-legible=""
                  style={{ "--g-radius": "var(--k1-r-sheet)", x: "-50%", y: "-50%" } as never}
                  initial={{ opacity: 0, scale: 0.94, filter: "blur(8px)" }}
                  animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                  exit={{ opacity: 0, scale: 0.97, filter: "blur(4px)" }}
                  transition={spring.soft}
                >
                  <SheetHeader title={title} description={description} />
                  <div className="min-h-0 flex-1 overflow-y-auto px-7 pb-6">{children}</div>
                  {footer && <div className="border-t border-hairline px-7 py-4">{footer}</div>}
                </motion.div>
              </Dialog.Content>
            ) : (
              <BottomSheet title={title} description={description} detents={detents} footer={footer} onClose={() => onOpenChange(false)} className={className}>
                {children}
              </BottomSheet>
            )}
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

function SheetHeader({ title, description, handle }: { title: string; description?: string; handle?: boolean }) {
  return (
    <div className="relative px-7 pt-6 pb-4">
      {handle && <div className="mx-auto -mt-3 mb-4 h-1.5 w-10 rounded-full bg-white/25" aria-hidden="true" />}
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <Dialog.Title className="k1-title text-20 text-ink">{title}</Dialog.Title>
          {description ? (
            <Dialog.Description className="mt-1 text-15 text-ink-2">{description}</Dialog.Description>
          ) : (
            <Dialog.Description className="sr-only">{title}</Dialog.Description>
          )}
        </div>
        <Dialog.Close
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-ink-2 outline-none hover:bg-white/[0.14] hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
          aria-label="Close"
        >
          <X className="size-4" />
        </Dialog.Close>
      </div>
    </div>
  );
}

function BottomSheet({
  title,
  description,
  detents,
  footer,
  children,
  onClose,
  className,
}: {
  title: string;
  description?: string;
  detents: number[];
  footer?: ReactNode;
  children: ReactNode;
  onClose: () => void;
  className?: string;
}) {
  const controls = useDragControls();
  const [vh, setVh] = useState(800);
  useEffect(() => {
    const u = () => setVh(window.innerHeight);
    u();
    window.addEventListener("resize", u);
    return () => window.removeEventListener("resize", u);
  }, []);
  const sorted = [...detents].sort((a, b) => a - b);
  const maxH = (sorted[sorted.length - 1] ?? 0.92) * vh;
  const stops = sorted.map((d) => maxH - d * vh); // y offsets (0 = fully open)
  const rest = stops[0] ?? 0;
  const y = useMotionValue(maxH);

  useEffect(() => {
    animate(y, rest, spring.soft);
  }, [rest, y]);

  function onDragEnd(_: unknown, info: PanInfo) {
    const projected = y.get() + info.velocity.y * 0.18;
    const lowest = stops[0] ?? 0;
    if (projected > lowest + 110 || info.velocity.y > 900) {
      onClose();
      return;
    }
    const nearest = stops.reduce((a, b) => (Math.abs(b - projected) < Math.abs(a - projected) ? b : a), lowest);
    animate(y, nearest, { ...spring.soft, velocity: info.velocity.y });
  }

  return (
    <Dialog.Content asChild forceMount>
      <motion.div
        className={cn("glass fixed inset-x-0 bottom-0 z-50 flex flex-col overflow-hidden rounded-b-none outline-none", className)}
        data-variant="thick"
        data-legible=""
        style={{ "--g-radius": "var(--k1-r-sheet)", height: maxH, y } as never}
        drag="y"
        dragControls={controls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: maxH }}
        dragElastic={{ top: 0.08, bottom: 0.6 }}
        onDragEnd={onDragEnd}
        exit={{ y: maxH, transition: spring.soft }}
      >
        <div onPointerDown={(e) => controls.start(e)} className="cursor-grab touch-none active:cursor-grabbing">
          <SheetHeader title={title} description={description} handle />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-7 pb-[max(24px,env(safe-area-inset-bottom))]">{children}</div>
        {footer && <div className="border-t border-hairline px-7 pt-4 pb-[max(16px,env(safe-area-inset-bottom))]">{footer}</div>}
      </motion.div>
    </Dialog.Content>
  );
}

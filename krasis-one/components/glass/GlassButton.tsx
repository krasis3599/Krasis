"use client";

import { AnimatePresence, motion, type HTMLMotionProps } from "motion/react";
import { Check, LoaderCircle } from "lucide-react";
import { useRef, useState, type CSSProperties, type ReactNode, type PointerEvent } from "react";
import { cn } from "@/lib/cn";
import { haptic } from "@/lib/haptics";
import { spring } from "@/lib/motion";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "destructive" | "icon";
export type ButtonSize = "sm" | "md" | "lg";

const glassVariant: Record<ButtonVariant, string | undefined> = {
  primary: "accent",
  secondary: "toolbar",
  ghost: undefined,
  destructive: "danger",
  icon: "toolbar",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-7 px-2.5 text-12 gap-1.5 [&_svg]:size-3.5",
  md: "h-8 px-3 text-13 gap-1.5 [&_svg]:size-4",
  lg: "h-10 px-4 text-14 gap-2 [&_svg]:size-4",
};
const iconSizes: Record<ButtonSize, string> = { sm: "size-7 [&_svg]:size-3.5", md: "size-8 [&_svg]:size-4", lg: "size-10 [&_svg]:size-[18px]" };

export type GlassButtonProps = Omit<HTMLMotionProps<"button">, "children"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** pill (default for primary/secondary/icon) or rounded (14px). */
  shape?: "pill" | "rounded";
  /** Wide buttons get the liquid squash on press. */
  wide?: boolean;
  loading?: boolean;
  success?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  children?: ReactNode;
  /** Accessible label (required for icon buttons). */
  label?: string;
};

type Ripple = { id: number; x: number; y: number; size: number };

/**
 * The signature Liquid Glass button: specular follows the pointer, press squashes on a spring
 * with a light ripple from the touch point, and it can show loading / success in place.
 */
export function GlassButton({
  variant = "secondary",
  size = "md",
  shape,
  wide,
  loading,
  success,
  leading,
  trailing,
  children,
  label,
  className,
  style,
  disabled,
  onPointerDown,
  onClick,
  ...rest
}: GlassButtonProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const isIcon = variant === "icon";
  const pill = shape ? shape === "pill" : variant === "icon";
  const gv = glassVariant[variant];
  const busy = loading || success;

  const press = wide ? { scaleX: 1.015, scaleY: 0.96 } : { scale: 0.97 };

  function handlePointerDown(e: PointerEvent<HTMLButtonElement>) {
    onPointerDown?.(e);
    if (disabled || busy) return;
    const el = ref.current;
    if (el) {
      const r = el.getBoundingClientRect();
      const size = Math.max(r.width, r.height) * 2.2;
      const id = performance.now();
      setRipples((rs) => [...rs.slice(-2), { id, x: e.clientX - r.left, y: e.clientY - r.top, size }]);
    }
    if (variant === "primary" || variant === "destructive") haptic();
  }

  return (
    <motion.button
      ref={ref}
      type="button"
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-label={label}
      whileTap={disabled || busy ? undefined : press}
            transition={spring.snappy}
      onPointerDown={handlePointerDown}
      onClick={busy ? undefined : onClick}
      className={cn(
        "relative inline-flex shrink-0 select-none items-center justify-center overflow-hidden font-medium",
        "outline-none transition-[color,opacity,filter] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        gv && "glass",
        isIcon ? iconSizes[size] : sizes[size],
        variant === "primary" && "k1-btn-primary text-accent-ink",
        variant === "secondary" && "text-ink",
        variant === "icon" && "text-ink",
        variant === "destructive" && "text-[#ffe1db]",
        variant === "ghost" && "rounded-btn text-ink-2 hover:bg-white/[0.06] hover:text-ink active:bg-white/[0.09]",
        disabled && "pointer-events-none opacity-40 saturate-50",
        className,
      )}
      data-variant={gv}
      data-specular={gv ? "" : undefined}
      data-interactive={gv ? "" : undefined}
            data-shape={pill ? "pill" : undefined}
      style={{ "--g-radius": pill ? "999px" : "var(--k1-r-btn)", ...(style as CSSProperties) } as never}
      {...rest}
    >
      {/* light ripples */}
      <span className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]" aria-hidden="true">
        <AnimatePresence>
          {ripples.map((rp) => (
            <motion.span
              key={rp.id}
              className="absolute rounded-full"
              style={{
                left: rp.x - rp.size / 2,
                top: rp.y - rp.size / 2,
                width: rp.size,
                height: rp.size,
                background:
                  variant === "primary"
                    ? "radial-gradient(circle, rgb(var(--k1-fg) / 0.16), transparent 60%)"
                    : "radial-gradient(circle, rgb(var(--k1-fg) / 0.08), transparent 60%)",
              }}
              initial={{ scale: 0, opacity: 0.9 }}
              animate={{ scale: 1, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 90, damping: 20 }}
              onAnimationComplete={() => setRipples((rs) => rs.filter((x) => x.id !== rp.id))}
            />
          ))}
        </AnimatePresence>
      </span>

      <AnimatePresence mode="popLayout" initial={false}>
        {loading ? (
          <motion.span
            key="loading"
            className="inline-flex items-center gap-2"
            initial={{ opacity: 0, scale: 0.6, filter: "blur(4px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.6, filter: "blur(4px)" }}
            transition={spring.snappy}
          >
            <LoaderCircle className="size-[1.15em] animate-spin" strokeWidth={2} aria-hidden="true" />
            {!isIcon && <span className="sr-only sm:not-sr-only">{children}</span>}
          </motion.span>
        ) : success ? (
          <motion.span
            key="success"
            className="inline-flex items-center gap-2"
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={spring.liquid}
          >
            <Check className="size-[1.2em]" strokeWidth={2.4} aria-hidden="true" />
            {!isIcon && children}
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            className="inline-flex items-center gap-[inherit] whitespace-nowrap"
            initial={{ opacity: 0, scale: 0.8, filter: "blur(4px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.8, filter: "blur(4px)" }}
            transition={spring.snappy}
          >
            {leading}
            {children}
            {trailing}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

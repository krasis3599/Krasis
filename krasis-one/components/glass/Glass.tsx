import type { CSSProperties, ElementType, ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "@/lib/cn";

export type GlassVariant = "window" | "panel" | "popover" | "pill" | "toolbar" | "thin" | "regular" | "thick" | "clear" | "accent" | "danger";
export type GlassRadius = "chip" | "btn" | "input" | "card" | "window" | "sheet" | "phone" | number;

const radiusVar: Record<Exclude<GlassRadius, number>, string> = {
  chip: "var(--k1-r-chip)",
  btn: "var(--k1-r-btn)",
  input: "var(--k1-r-input)",
  card: "var(--k1-r-card)",
  window: "var(--k1-r-window)",
  sheet: "var(--k1-r-sheet)",
  phone: "var(--k1-r-phone)",
};

export type GlassProps<T extends ElementType = "div"> = {
  as?: T;
  variant?: GlassVariant;
  radius?: GlassRadius;
  /** Edge refraction (Chromium only). Defaults on for all but `thin`. */
  refract?: boolean;
  /** Pointer-tracking specular highlight. */
  specular?: boolean;
  /** Brighten edge light on hover. */
  interactive?: boolean;
  /** Adds a dark tint under text for guaranteed AA contrast. */
  legible?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
} & Omit<ComponentPropsWithRef<T>, "as" | "className" | "style" | "children">;

/** Smoked glass. Windows, bars, pills, popovers and sheets float over the painting as one of these. */
export function Glass<T extends ElementType = "div">({
  as,
  variant = "regular",
  radius = "card",
  refract,
  specular = true,
  interactive,
  legible,
  className,
  style,
  children,
  ...rest
}: GlassProps<T>) {
  const Comp: ElementType = as ?? "div";
  const r = typeof radius === "number" ? `${radius}px` : radiusVar[radius];
  const doRefract = refract ?? false;
  return (
    <Comp
      className={cn("glass", className)}
      data-variant={variant}
      data-shape={radius === "chip" ? "pill" : undefined}
      data-refract={doRefract ? "" : undefined}
      data-specular={specular ? "" : undefined}
      data-interactive={interactive ? "" : undefined}
      data-legible={legible ? "" : undefined}
      style={{ "--g-radius": r, ...style } as CSSProperties}
      {...rest}
    >
      {children}
    </Comp>
  );
}

import { cn } from "@/lib/cn";

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")).toUpperCase();
}

const sizes = { xs: "size-6 text-[10px]", sm: "size-8 text-12", md: "size-10 text-13", lg: "size-14 text-17", xl: "size-20 text-24" };

/** Initials on a deterministic, low-saturation gradient (no photos of real people). */
export function Avatar({
  name,
  size = "md",
  status,
  className,
}: {
  name: string;
  size?: keyof typeof sizes;
  status?: "online" | "away" | "bot";
  className?: string;
}) {
  const h = hash(name) % 360;
  const bg = `linear-gradient(145deg, hsl(${h} 38% 42%), hsl(${(h + 40) % 360} 42% 24%))`;
  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-full font-semibold text-paper/90 shadow-[inset_0_1px_0_rgb(255_255_255/0.25),inset_0_0_0_1px_rgb(255_255_255/0.08)]",
          sizes[size],
        )}
        style={{ background: bg }}
        role="img"
        aria-label={name}
      >
        {initials(name)}
      </span>
      {status && (
        <span
          className={cn(
            "absolute -right-0.5 -bottom-0.5 size-3 rounded-full ring-2 ring-canvas",
            status === "online" && "bg-success",
            status === "away" && "bg-warning",
            status === "bot" && "bg-accent",
          )}
          aria-hidden="true"
        />
      )}
    </span>
  );
}

export function AvatarStack({ names, max = 4, size = "sm" }: { names: string[]; max?: number; size?: keyof typeof sizes }) {
  const shown = names.slice(0, max);
  const more = names.length - shown.length;
  return (
    <span className="inline-flex items-center">
      {shown.map((n, i) => (
        <Avatar key={n + i} name={n} size={size} className={cn(i > 0 && "-ml-2", "rounded-full ring-2 ring-canvas")} />
      ))}
      {more > 0 && (
        <span className={cn("-ml-2 inline-flex items-center justify-center rounded-full bg-white/10 font-semibold text-ink-2 ring-2 ring-canvas", sizes[size])}>
          +{more}
        </span>
      )}
    </span>
  );
}

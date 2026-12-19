import { BASE } from "@/lib/base";
import { cn } from "@/lib/cn";

/**
 * Krasis One's avatar: the supplied app icon. While thinking, the handwritten "one" writes itself on
 * (a mask sweeps left → right over it). No glow.
 */
export function AgentAvatar({ size = 28, thinking, className }: { size?: number; thinking?: boolean; className?: string }) {
  return (
    <span className={cn("relative inline-block shrink-0 overflow-hidden rounded-[28%]", className)} style={{ width: size, height: size }} role="img" aria-label={thinking ? "Krasis One is working" : "Krasis One"}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${BASE}/brand/krasis-one-icon-dark.svg`} alt="" width={size} height={size} className="block size-full" draggable={false} />
      {thinking && <span className="k1-write-mask absolute" aria-hidden="true" />}
    </span>
  );
}

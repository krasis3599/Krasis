import { BASE } from "@/lib/base";
import Image from "next/image";
import { cn } from "@/lib/cn";

/** The supplied Krasis One wordmark ("Krasis." with the handwritten "one"). Never redrawn. */
export function Logo({ className, priority }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src={`${BASE}/brand/krasis-one-wordmark-dark.svg`}
      alt="Krasis One"
      width={3907}
      height={940}
      unoptimized
      priority={priority}
      className={cn("h-6 w-auto select-none", className)}
      draggable={false}
    />
  );
}

/** The supplied app icon (italic serif "K" with the handwritten "one"). */
export function LogoIcon({ className, size = 24 }: { className?: string; size?: number }) {
  return (
    <Image
      src={`${BASE}/brand/krasis-one-icon-dark.svg`}
      alt="Krasis One"
      width={size}
      height={size}
      unoptimized
      className={cn("select-none", className)}
      draggable={false}
    />
  );
}

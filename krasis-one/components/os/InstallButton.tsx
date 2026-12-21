"use client";

import { useEffect, useState } from "react";
import { Download, Share } from "lucide-react";
import { Popover } from "@/components/glass/Popover";
import { cn } from "@/lib/cn";
import { useMounted } from "@/lib/hooks/useMounted";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/** "Install Krasis One" — uses the browser's install prompt where there is one, otherwise shows how. */
export function InstallButton({ className }: { className?: string }) {
  const [evt, setEvt] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(
    () => typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true),
  );
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvt(e as InstallEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const mounted = useMounted();
  if (installed && mounted) return null;

  const cls = cn(
    "flex h-8 w-full items-center justify-center gap-2 rounded-[10px] bg-white/[0.06] text-12 font-medium text-ink shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)] hover:bg-white/[0.1]",
    className,
  );

  if (evt)
    return (
      <button
        type="button"
        className={cls}
        onClick={async () => {
          await evt.prompt();
          const r = await evt.userChoice;
          if (r.outcome === "accepted") setInstalled(true);
          setEvt(null);
        }}
      >
        <Download className="size-3.5" /> Install Krasis One
      </button>
    );

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      side="top"
      className="w-[280px]"
      trigger={
        <button type="button" className={cls}>
          <Download className="size-3.5" /> Install Krasis One
        </button>
      }
    >
      <p className="k1-title text-13 text-ink">Install it like an app</p>
      <ul className="mt-2 space-y-2 text-12 text-ink-2">
        <li>
          <b className="text-ink">Chrome or Edge:</b> click the install icon at the right of the address bar.
        </li>
        <li className="flex flex-wrap items-center gap-1">
          <b className="text-ink">iPhone (Safari):</b> tap <Share className="inline size-3.5" /> Share, then “Add to Home Screen”.
        </li>
        <li>
          <b className="text-ink">Android:</b> menu ⋮ → “Install app”.
        </li>
      </ul>
    </Popover>
  );
}

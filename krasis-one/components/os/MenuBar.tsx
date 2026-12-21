"use client";

import { useEffect, useState } from "react";
import { Search, TerminalSquare, Workflow } from "lucide-react";
import { useUI } from "@/lib/store/ui";
import { useMounted } from "@/lib/hooks/useMounted";
import { cn } from "@/lib/cn";

function Clock() {
  const mounted = useMounted();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);
  if (!mounted) return <span className="w-28" />;
  const f = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
  return (
    <span className="k1-num" title="India Standard Time">
      {f.format(now).replace(",", "").replace(/\b(am|pm)\b/i, (m) => m.toLowerCase())}
    </span>
  );
}

/** The app's own top bar (desktop): where you are, search, activity, status. */
export function TopBar({ title, sub }: { title: string; sub?: string }) {
  const setPalette = useUI((s) => s.setPalette);
  const panel = useUI((s) => s.panel);
  const setPanel = useUI((s) => s.setPanel);
  const item = "flex h-8 items-center gap-1.5 rounded-[9px] px-2.5 text-12 text-ink-2 outline-none hover:bg-white/[0.07] hover:text-ink focus-visible:bg-white/[0.08]";
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-white/[0.06] pr-2 pl-5">
      <div className="min-w-0">
        <p className="truncate text-13 font-semibold text-ink">{title}</p>
      </div>
      {sub && <p className="truncate text-12 text-ink-3 max-xl:hidden">· {sub}</p>}

      <button type="button" onClick={() => setPalette(true)} className="mx-auto flex h-8 w-[min(380px,34vw)] items-center gap-2 rounded-[10px] bg-white/[0.05] px-3 text-12 text-ink-3 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.07)] hover:bg-white/[0.08] hover:text-ink-2" aria-label="Search and commands (⌘K)">
        <Search className="size-3.5" strokeWidth={1.7} />
        <span className="flex-1 text-left">Search or find a question…</span>
        <kbd className="font-sans text-11 text-ink-3">⌘K</kbd>
      </button>

      <div className="flex items-center gap-0.5">
        <span className={cn(item, "cursor-default hover:bg-transparent hover:text-ink-2 max-xl:hidden")} title="WhatsApp, Instagram and Google are connected (simulated)">
          <span className="k1-live-dot" aria-hidden="true" />
          Connected
        </span>
        <button type="button" className={cn(item, panel === "activity" && "bg-white/[0.08] text-ink")} aria-pressed={panel === "activity"} onClick={() => setPanel(panel === "activity" ? null : "activity")}>
          <TerminalSquare className="size-3.5" strokeWidth={1.7} />
          <span className="max-xl:hidden">Activity</span>
        </button>
        <button type="button" className={cn(item, panel === "agent" && "bg-white/[0.08] text-ink")} aria-pressed={panel === "agent"} onClick={() => setPanel(panel === "agent" ? null : "agent")} aria-label="Agent run">
          <Workflow className="size-3.5" strokeWidth={1.7} />
        </button>
        <span className="px-2 text-12 text-ink-3 max-xl:hidden">
          <Clock />
        </span>
      </div>
    </header>
  );
}

"use client";

import { useEffect, useState } from "react";
import { Check, ImageIcon, Search, TerminalSquare, Workflow } from "lucide-react";
import { Popover } from "@/components/glass/Popover";
import { usePrefs } from "@/lib/store/prefs";
import { useUI } from "@/lib/store/ui";
import { business } from "@/lib/mock/emberOak";
import { isSolid, solids, wallpaperById, wallpapers, wallpaperSrc } from "@/lib/wallpapers";
import { useMounted } from "@/lib/hooks/useMounted";
import { useWallpaperId } from "./Wallpaper";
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

export function WallpaperPicker({ grid = 3, onPick }: { grid?: number; onPick?: () => void }) {
  const current = useWallpaperId();
  const set = usePrefs((s) => s.set);
  const all = usePrefs((s) => s.wallpaper);
  const wp = wallpaperById(current);
  return (
    <div>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${grid}, minmax(0, 1fr))` }} role="radiogroup" aria-label="Wallpaper">
        {solids.map((w) => (
          <button
            key={w.id}
            type="button"
            role="radio"
            aria-checked={w.id === current}
            aria-label={`${w.title} background`}
            onClick={() => {
              set({ wallpaper: { ...all, [business.id]: w.id } });
              onPick?.();
            }}
            className={cn(
              "relative flex aspect-[16/10] items-end overflow-hidden rounded-[7px] p-1.5 text-left shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.14)] outline-none focus-visible:ring-2 focus-visible:ring-accent",
              w.id === current && "ring-2 ring-accent",
            )}
            style={{ background: w.fill }}
          >
            <span className={cn("text-[10px] font-medium", w.light ? "text-[rgb(40_36_34)]" : "text-[rgb(236_234_230/0.8)]")}>{w.title}</span>
            {w.id === current && (
              <span className="absolute right-1 bottom-1 grid size-4 place-items-center rounded-full bg-accent text-accent-ink">
                <Check className="size-2.5" strokeWidth={3} />
              </span>
            )}
          </button>
        ))}
        {wallpapers.map((w) => (
          <button
            key={w.id}
            type="button"
            role="radio"
            aria-checked={w.id === current}
            aria-label={`${w.title}, ${w.artist}`}
            onClick={() => {
              set({ wallpaper: { ...all, [business.id]: w.id } });
              onPick?.();
            }}
            className={cn(
              "relative aspect-[16/10] overflow-hidden rounded-[7px] shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.1)] outline-none focus-visible:ring-2 focus-visible:ring-accent",
              w.id === current && "ring-2 ring-accent",
            )}
            style={{ backgroundImage: `url(${w.lqip})`, backgroundSize: "cover" }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={wallpaperSrc(w.id, 828)} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
            {w.id === current && (
              <span className="absolute right-1 bottom-1 grid size-4 place-items-center rounded-full bg-accent text-accent-ink">
                <Check className="size-2.5" strokeWidth={3} />
              </span>
            )}
          </button>
        ))}
      </div>
      <p className="mt-2.5 text-11 leading-snug text-ink-3">
        <span className="k1-serif text-13 text-ink-2">{wp.title}</span>
        <br />
        {isSolid(wp) ? "Plain background" : `${wp.artist}, ${wp.year} · The Met, Open Access (CC0)`}
      </p>
    </div>
  );
}

/** The app's own top bar (desktop): where you are, search, activity, wallpaper, status. */
export function TopBar({ title, sub }: { title: string; sub?: string }) {
  const setPalette = useUI((s) => s.setPalette);
  const panel = useUI((s) => s.panel);
  const setPanel = useUI((s) => s.setPanel);
  const [wpOpen, setWpOpen] = useState(false);
  const item = "flex h-8 items-center gap-1.5 rounded-[9px] px-2.5 text-12 text-ink-2 outline-none hover:bg-white/[0.07] hover:text-ink focus-visible:bg-white/[0.08]";
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-white/[0.06] pr-2 pl-5">
      <div className="min-w-0">
        <p className="truncate text-13 font-semibold text-ink">{title}</p>
      </div>
      {sub && <p className="truncate text-12 text-ink-3 max-xl:hidden">· {sub}</p>}

      <button type="button" onClick={() => setPalette(true)} className="mx-auto flex h-8 w-[min(380px,34vw)] items-center gap-2 rounded-[10px] bg-white/[0.05] px-3 text-12 text-ink-3 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.07)] hover:bg-white/[0.08] hover:text-ink-2" aria-label="Search and commands (⌘K)">
        <Search className="size-3.5" strokeWidth={1.7} />
        <span className="flex-1 text-left">Search or ask Krasis One…</span>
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
        <Popover
          open={wpOpen}
          onOpenChange={setWpOpen}
          align="end"
          className="w-[360px]"
          trigger={
            <button type="button" className={item} aria-label="Change wallpaper">
              <ImageIcon className="size-3.5" strokeWidth={1.7} />
            </button>
          }
        >
          <p className="k1-label mb-2">Wallpaper</p>
          <WallpaperPicker />
        </Popover>
        <span className="px-2 text-12 text-ink-3 max-xl:hidden">
          <Clock />
        </span>
      </div>
    </header>
  );
}

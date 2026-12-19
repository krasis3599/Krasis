"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CornerDownLeft, Image as ImageIcon, MessageCircle, RotateCcw, Search, Sparkles, TerminalSquare, User, Workflow, CalendarPlus } from "lucide-react";
import { useDemo } from "@/lib/store/demo";
import { usePrefs } from "@/lib/store/prefs";
import { useUI } from "@/lib/store/ui";
import { send } from "@/lib/agent-sim/runner";
import { sections } from "@/lib/nav";
import { business } from "@/lib/mock/emberOak";
import { solids, wallpapers } from "@/lib/wallpapers";
import { cn } from "@/lib/cn";

type Cmd = { id: string; group: string; label: string; hint?: string; icon: ReactNode; run: () => void };

/** Spotlight-style ⌘K: every screen, customer and demo action. */
export function CommandPalette() {
  const open = useUI((s) => s.paletteOpen);
  const setOpen = useUI((s) => s.setPalette);
  const setTalk = useUI((s) => s.setTalk);
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const conversations = useDemo((s) => s.conversations);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!useUI.getState().paletteOpen);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  const all = useMemo<Cmd[]>(() => {
    const ui = useUI.getState();
    return [
      ...sections.map((s) => {
        const Icon = s.icon;
        return { id: `go-${s.id}`, group: "Screens", label: s.label, hint: s.blurb, icon: <Icon />, run: () => router.push(`/app/${s.id}`) };
      }),
      ...conversations.map((c) => ({ id: `c-${c.id}`, group: "Customers", label: c.name, hint: `${c.visits} visits · ${c.tags.join(", ") || "Customer"}`, icon: <User />, run: () => router.push(`/app/inbox?c=${c.id}`) })),
      { id: "new-booking", group: "Actions", label: "New booking", icon: <CalendarPlus />, run: () => ui.setBookingOpen(true) },
      { id: "act-log", group: "Panels", label: "Open activity log", icon: <TerminalSquare />, run: () => ui.setPanel("activity") },
      { id: "act-graph", group: "Panels", label: "Open agent run", icon: <Workflow />, run: () => ui.setPanel("agent") },
      ...solids.map((w) => ({
        id: `wp-${w.id}`,
        group: "Wallpaper",
        label: `Background: ${w.title}`,
        hint: "Plain colour",
        icon: <ImageIcon />,
        run: () => usePrefs.getState().set({ wallpaper: { ...usePrefs.getState().wallpaper, [business.id]: w.id } }),
      })),
      ...wallpapers.map((w) => ({
        id: `wp-${w.id}`,
        group: "Wallpaper",
        label: `Wallpaper: ${w.title}`,
        hint: `${w.artist}, ${w.year}`,
        icon: <ImageIcon />,
        run: () => usePrefs.getState().set({ wallpaper: { ...usePrefs.getState().wallpaper, [business.id]: w.id } }),
      })),
      {
        id: "reset",
        group: "Demo",
        label: "Reset demo",
        hint: "Restore seed data",
        icon: <RotateCcw />,
        run: () => {
          useDemo.getState().reset();
          router.push("/app/home");
        },
      },
    ];
  }, [conversations, router]);

  const term = q.trim().toLowerCase();
  const results: Cmd[] = term
    ? [
        ...all.filter((c) => c.label.toLowerCase().includes(term) || c.hint?.toLowerCase().includes(term)).slice(0, 12),
        {
          id: "ask",
          group: "Ask",
          label: `Ask Krasis One: “${q.trim()}”`,
          icon: <Sparkles />,
          run: () => {
            setTalk(true);
            void send(q.trim());
          },
        },
      ]
    : all.filter((c) => c.group === "Screens" || c.group === "Windows" || c.id === "reset");

  const pick = (c: Cmd | undefined) => {
    if (!c) return;
    setOpen(false);
    setQ("");
    setSel(0);
    c.run();
  };

  let lastGroup = "";
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) {
          setQ("");
          setSel(0);
        }
      }}
    >
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div className="fixed inset-0 z-[1100] bg-black/30" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount aria-describedby={undefined}>
              <motion.div
                className="glass fixed top-[16vh] left-1/2 z-[1101] flex max-h-[60vh] w-[min(620px,calc(100vw-24px))] -translate-x-1/2 flex-col overflow-hidden outline-none"
                data-variant="popover"
                style={{ ["--g-radius" as string]: "14px" }}
                initial={{ opacity: 0, scale: 0.97, filter: "blur(6px)" }}
                animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                exit={{ opacity: 0, scale: 0.98, filter: "blur(4px)" }}
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              >
                <Dialog.Title className="sr-only">Search Krasis One</Dialog.Title>
                <div className="flex h-12 shrink-0 items-center gap-2.5 border-b border-white/[0.07] px-4">
                  <Search className="size-4 text-ink-3" />
                  <input
                    autoFocus
                    value={q}
                    onChange={(e) => {
                      setQ(e.target.value);
                      setSel(0);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown") {
                        e.preventDefault();
                        setSel((s) => Math.min(s + 1, results.length - 1));
                      } else if (e.key === "ArrowUp") {
                        e.preventDefault();
                        setSel((s) => Math.max(s - 1, 0));
                      } else if (e.key === "Enter") {
                        e.preventDefault();
                        pick(results[sel]);
                      }
                    }}
                    placeholder="Search screens, customers, actions — or ask anything"
                    className="flex-1 bg-transparent text-14 text-ink outline-none placeholder:text-ink-3"
                    aria-label="Search"
                    role="combobox"
                    aria-expanded
                    aria-controls="k1-cmd-list"
                    aria-activedescendant={results[sel] ? `cmd-${results[sel].id}` : undefined}
                  />
                  <kbd className="rounded-[5px] bg-white/[0.07] px-1.5 py-0.5 font-sans text-11 text-ink-3">esc</kbd>
                </div>
                <div ref={listRef} id="k1-cmd-list" role="listbox" className="k1-scroll min-h-0 flex-1 overflow-y-auto p-1.5">
                  {results.map((c, i) => {
                    const head = c.group !== lastGroup;
                    lastGroup = c.group;
                    return (
                      <div key={c.id}>
                        {head && <p className="k1-label px-2.5 pt-2 pb-1">{c.group}</p>}
                        <div
                          id={`cmd-${c.id}`}
                          role="option"
                          aria-selected={i === sel}
                          onMouseMove={() => setSel(i)}
                          onClick={() => pick(c)}
                          className={cn("flex h-8 cursor-default items-center gap-2.5 rounded-[7px] px-2.5 text-13 [&_svg]:size-[15px] [&_svg]:stroke-[1.6]", i === sel ? "bg-white/[0.09] text-ink" : "text-ink-2")}
                        >
                          <span className={i === sel ? "text-accent-text" : "text-ink-3"}>{c.icon}</span>
                          <span className="truncate">{c.label}</span>
                          {c.hint && <span className="ml-auto truncate pl-3 text-12 text-ink-3">{c.hint}</span>}
                          {i === sel && <CornerDownLeft className="ml-1 shrink-0 text-ink-3" />}
                        </div>
                      </div>
                    );
                  })}
                  {!results.length && (
                    <p className="flex items-center gap-2 p-4 text-13 text-ink-3">
                      <MessageCircle className="size-4" /> Nothing found
                    </p>
                  )}
                </div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}

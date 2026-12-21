"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { CalendarDays, Home, Inbox, MessageCircle, MoreHorizontal, Search } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Glass } from "@/components/glass/Glass";
import { TabBar } from "@/components/glass/TabBar";
import { TopBar } from "@/components/os/MenuBar";
import { Sidebar, useCounts } from "@/components/os/Sidebar";
import { cn } from "@/lib/cn";
import { TalkBar } from "@/components/os/TalkBar";
import { CommandPalette } from "@/components/os/CommandPalette";
import { BookingSheet, RightPanel } from "@/components/os/SideWindows";
import { useDemo } from "@/lib/store/demo";
import { usePrefs } from "@/lib/store/prefs";
import { useUI } from "@/lib/store/ui";
import { sectionById } from "@/lib/nav";
import { business } from "@/lib/mock/emberOak";
import { BASE } from "@/lib/base";
import { pick } from "@/lib/tenant";

/**
 * The Krasis One app, full window — the way it runs once installed.
 * Desktop: painting behind two smoked-glass panes (sidebar · workspace with its own top bar),
 * a slide-in activity / agent panel, the "Ask Krasis One" pill and ⌘K.
 * Phone: one full-height glass screen, a top bar with the logo, a floating tab bar and the Talk pill.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const counts = useCounts();
  const setPalette = useUI((s) => s.setPalette);

  // Persisted stores hydrate after mount so server HTML and first paint match.
  useEffect(() => {
    void Promise.resolve(usePrefs.persist.rehydrate());
    void Promise.resolve(useDemo.persist.rehydrate()).then(() => {
      const s = useDemo.getState();
      for (const m of s.chat) if (m.running || m.streaming) s.patchChat(m.id, { running: false, streaming: false, steps: m.steps?.map((x) => ({ ...x, done: true })) });
    });
    // Installable + works offline.
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE}/` }).catch(() => {});
    }
  }, []);

  const section = pathname.split("/")[2] ?? "home";
  const meta = sectionById(section);
  const immersive = useUI((s) => s.immersive);
  const inChat = section === "chat";
  // Screens with their own message box at the bottom don't get the floating Talk pill over it.
  const ownComposer = inChat || section === "inbox";
  const mobileTabs = ["home", "chat", "inbox", "bookings"];
  const mobileTop = !inChat && !immersive;

  return (
    <>
      <div className="k1-shell fixed inset-0 flex gap-2 lg:pr-[max(8px,env(safe-area-inset-right))] lg:pb-[max(8px,env(safe-area-inset-bottom))] lg:pl-[max(8px,env(safe-area-inset-left))]">
        <Glass variant="window" radius={16} specular={false} className="h-full shrink-0 overflow-hidden max-lg:hidden">
          <Sidebar active={section} />
        </Glass>

        <Glass variant="window" radius={16} specular={false} className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden max-lg:!rounded-none">
          <div className="k1-safe-top max-lg:hidden">
            <TopBar title={meta?.label ?? "Krasis One"} sub={meta?.blurb} />
          </div>
          {mobileTop && (
            <header className="flex shrink-0 items-center gap-2 border-b border-white/[0.06] px-4 pt-[max(10px,env(safe-area-inset-top))] pb-2.5 lg:hidden">
              <Link href="/app/home" aria-label="Krasis One home" className="mr-auto">
                <Logo className="h-[30px]" priority />
              </Link>
              <button type="button" onClick={() => setPalette(true)} aria-label="Search" className="grid size-9 place-items-center rounded-full text-ink-2 hover:bg-white/[0.07] hover:text-ink">
                <Search className="size-[18px]" />
              </button>
              <Link href="/app/more" aria-label={business.name} className="size-8 overflow-hidden rounded-full shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.12)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={business.photo} alt="" className="size-full object-cover" />
              </Link>
            </header>
          )}
          <main id="content" className={cn("k1-scroll relative min-h-0 flex-1 overflow-y-auto overscroll-contain", !ownComposer && !immersive && "lg:pb-[76px]")}>
            {children}
          </main>
          <div className="max-lg:hidden">
            <RightPanel />
          </div>
        </Glass>
      </div>

      <TalkBar hidden={ownComposer || immersive} className="bottom-[max(20px,calc(env(safe-area-inset-bottom)+12px))] lg:right-2 lg:left-[264px] max-lg:bottom-[calc(88px+env(safe-area-inset-bottom))]" />

      {!inChat && !immersive && (
        <div className="lg:hidden">
          <TabBar
            value={mobileTabs.includes(section) ? section : "more"}
            onChange={(v) => router.push(`/app/${v}`)}
            items={[
              { value: "home", label: "Home", icon: <Home /> },
              { value: "chat", label: "Chat", icon: <MessageCircle /> },
              { value: "inbox", label: "Inbox", icon: <Inbox />, badge: counts.inbox },
              { value: "bookings", label: pick("Bookings", "Meetings"), icon: <CalendarDays /> },
              { value: "more", label: "More", icon: <MoreHorizontal />, badge: counts.approvals },
            ]}
          />
        </div>
      )}
      <BookingSheet />
      <CommandPalette />
    </>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronsUpDown } from "lucide-react";
import { Popover } from "@/components/glass/Popover";
import { Logo } from "@/components/brand/Logo";
import { InstallButton } from "@/components/os/InstallButton";
import { useToast } from "@/components/glass/Toast";
import { useDemo } from "@/lib/store/demo";
import { business, tenants, today, usage } from "@/lib/mock/emberOak";
import { groupLabel, groups as groupOrder, sections, type Group, type Section } from "@/lib/nav";
import { inr, num } from "@/lib/format/money";
import { useMounted } from "@/lib/hooks/useMounted";
import { cn } from "@/lib/cn";
import { pick } from "@/lib/tenant";

export function useCounts(): Record<string, number | undefined> {
  const mounted = useMounted();
  const approvals = useDemo((s) => s.approvals.length);
  const inbox = useDemo((s) => s.conversations.reduce((n, c) => n + c.unread, 0));
  const bookings = useDemo((s) => s.bookings.filter((b) => b.status === "confirmed" || b.status === "pending" || b.status === "seated").length);
  if (!mounted) return {};
  return { approvals: approvals || undefined, inbox: inbox || undefined, bookings, [pick("orders", "jobs")]: today.orders };
}

export function WorkspaceSwitcher() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      align="start"
      className="w-64 p-1.5"
      trigger={
        <button type="button" className="flex w-full items-center gap-2.5 rounded-[9px] p-1.5 text-left outline-none hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-accent" aria-label="Switch workspace">
          <Image src={business.photo} alt="" width={28} height={28} className="size-7 shrink-0 rounded-[7px] object-cover" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-13 font-semibold text-ink">{business.name}</span>
            <span className="block truncate text-11 text-ink-3">{business.area}</span>
          </span>
          <ChevronsUpDown className="size-3.5 shrink-0 text-ink-3" />
        </button>
      }
    >
      <p className="k1-label px-2 pt-1.5 pb-1">Workspaces</p>
      {tenants.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => {
            setOpen(false);
            if (t.id !== business.id) toast.show({ title: t.name, detail: "Its full demo workspace arrives in the next phase.", tone: "info" });
          }}
          className="flex h-9 w-full items-center gap-2.5 rounded-[8px] px-2 text-left outline-none hover:bg-white/[0.07] focus-visible:bg-white/[0.07]"
        >
          <Image src={t.photo} alt="" width={20} height={20} className="size-5 rounded-[5px] object-cover" />
          <span className="min-w-0 flex-1 truncate text-13 text-ink">{t.name}</span>
          <span className="text-11 text-ink-3">{t.area}</span>
          {t.id === business.id && <Check className="size-3.5 text-accent-text" />}
        </button>
      ))}
    </Popover>
  );
}

function Row({ s, active, count }: { s: Section; active: boolean; count?: number }) {
  const Icon = s.icon;
  return (
    <Link
      href={`/app/${s.id}`}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex h-7 items-center gap-2.5 rounded-[8px] px-2 text-13 outline-none transition-colors focus-visible:outline-2 focus-visible:outline-accent",
        active ? "bg-white/[0.09] text-ink shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]" : "text-ink-2 hover:bg-white/[0.05] hover:text-ink",
      )}
    >
      <Icon className={cn("size-[15px] shrink-0", active ? "text-accent-text" : "text-ink-3 group-hover:text-ink-2")} strokeWidth={1.6} />
      <span className="flex-1 truncate">{s.label}</span>
      {count !== undefined && <span className={cn("k1-num text-12", s.id === "approvals" ? "text-accent-text" : "text-ink-3")}>{num(count)}</span>}
    </Link>
  );
}

function Usage() {
  return (
    <div className="space-y-2 rounded-[10px] bg-white/[0.03] p-2.5 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.05)]">
      <p className="k1-label">This month</p>
      {usage.map((u) => {
        const pct = u.used / u.cap;
        return (
          <div key={u.label}>
            <div className="flex items-baseline justify-between text-12">
              <span className="text-ink-2">{u.label}</span>
              <span className="k1-num text-ink-3">
                {u.money ? inr(u.used) : num(u.used)} <span className="text-ink-3/70">/ {u.money ? inr(u.cap) : num(u.cap)}</span>
              </span>
            </div>
            <div className="mt-1 h-[3px] overflow-hidden rounded-full bg-white/[0.08]" role="meter" aria-valuenow={Math.round(pct * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={u.label}>
              <div className={cn("h-full rounded-full", pct > 0.8 ? "bg-warning" : "bg-white/[0.5]")} style={{ width: `${pct * 100}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function Sidebar({ active }: { active: string }) {
  const counts = useCounts();
  const groups = groupOrder.map((g) => ({ g, items: sections.filter((s) => s.group === g) }));
  const [closed, setClosed] = useState<Partial<Record<Group, boolean>>>({});
  const list = useRef<HTMLDivElement>(null);
  const edges = useCallback(() => {
    const el = list.current;
    if (!el) return;
    el.toggleAttribute("data-more-up", el.scrollTop > 2);
    el.toggleAttribute("data-more-down", el.scrollTop + el.clientHeight < el.scrollHeight - 2);
  }, []);
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    // Bring the current section into view only if it's hidden; otherwise start at the top.
    const row = el.querySelector<HTMLElement>("[aria-current=page]");
    if (row) {
      const r = row.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      if (r.top < box.top || r.bottom > box.bottom) el.scrollTop += r.top - box.top - box.height / 2 + r.height / 2;
    }
    edges();
    const ro = new ResizeObserver(edges);
    ro.observe(el);
    return () => ro.disconnect();
  }, [active, closed, edges]);
  return (
    <nav aria-label="Sections" className="k1-safe-top flex h-full w-[248px] shrink-0 flex-col">
      <Link href="/app/home" className="flex h-16 shrink-0 items-center px-4 pt-1" aria-label="Krasis One home">
        <Logo className="h-[34px]" priority />
      </Link>
      <div className="px-2 pb-2">
        <WorkspaceSwitcher />
      </div>
      <div ref={list} onScroll={edges} className="k1-scroll k1-fade min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {groups.map(({ g, items }) => (
          <div key={g} className="mt-2.5 first:mt-0.5">
            <button
              type="button"
              aria-expanded={!closed[g]}
              onClick={() => setClosed((c) => ({ ...c, [g]: !c[g] }))}
              className="k1-label group/g flex w-full items-center justify-between rounded-[6px] px-2 pb-0.5 text-left hover:text-ink-2"
            >
              {groupLabel[g]}
              <ChevronDown className={cn("size-3 opacity-0 transition-transform group-hover/g:opacity-100", closed[g] && "-rotate-90 opacity-100")} />
            </button>
            {(!closed[g] || items.some((s) => s.id === active)) && (
              <div className="space-y-px">
                {items
                  .filter((s) => !closed[g] || s.id === active)
                  .map((s) => (
                    <Row key={s.id} s={s} active={active === s.id} count={counts[s.id]} />
                  ))}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="space-y-1.5 p-2">
        <Usage />
        <InstallButton />
      </div>
    </nav>
  );
}

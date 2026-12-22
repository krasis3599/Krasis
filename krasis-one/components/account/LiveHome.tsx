"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Check, CheckCircle2, Inbox, Mail, MessageCircle, Repeat, Send, ShieldCheck, Users } from "lucide-react";
import { Card, CardHead, Page, Reveal, ScreenHeader } from "@/components/app/ui";
import { supabase } from "@/lib/live/client";
import { contactLabel, useAutomations, useConversations, useCustomers, useMe, useRuns } from "@/lib/live/data";
import { useAccount, type AccountInfo } from "@/lib/live/account";
import { cn } from "@/lib/cn";
import { EarningsCard } from "@/components/account/LiveEarnings";
import { usePerms } from "@/lib/live/seat";

const greeting = () => {
  const h = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export const shortWhen = (iso: string) => {
  const d = new Date(iso);
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m ago`;
  if (mins < 24 * 60) return `${Math.round(mins / 60)}h ago`;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
};

/** Messages sent in the last 7 days (outbound, not failed). */
function useSentThisWeek(businessId: string) {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    let on = true;
    void (async () => {
      const sb = await supabase();
      if (!sb) return;
      const since = new Date(Date.now() - 7 * 86_400_000).toISOString();
      const { count } = await sb.from("messages").select("id", { count: "exact", head: true }).eq("business_id", businessId).eq("direction", "out").neq("status", "failed").gte("created_at", since);
      if (on) setN(count ?? 0);
    })();
    return () => {
      on = false;
    };
  }, [businessId]);
  return n;
}

function Stat({ label, value, href, icon: Icon, tone }: { label: string; value: number | null; href: string; icon: typeof Inbox; tone?: "accent" }) {
  return (
    <Link href={href} className="k1-surface group block p-4 transition-colors hover:bg-white/[0.05]">
      <div className="flex items-center justify-between">
        <span className="k1-label">{label}</span>
        <Icon className={cn("size-4", tone === "accent" && value ? "text-accent-text" : "text-ink-3")} strokeWidth={1.7} />
      </div>
      <p className="k1-num mt-2 text-[30px] leading-none font-semibold text-ink">{value ?? "–"}</p>
    </Link>
  );
}

export function LiveHome({ account, biz }: { account: AccountInfo; biz: { id: string; name: string } }) {
  const conversations = useConversations(biz.id);
  const customers = useCustomers(biz.id);
  const automations = useAutomations(biz.id);
  const runs = useRuns(biz.id, 60);
  const sent = useSentThisWeek(biz.id);
  const { me } = useMe(true);
  const state = useAccount((s) => s.state);
  const twoStep = state.phase === "ready" && state.twoStep;
  const perms = usePerms();
  const showEarnings = perms.owner && perms.has("earnings");

  const unread = conversations ? conversations.reduce((n, c) => n + c.unread, 0) : null;
  const waiting = runs ? runs.filter((r) => r.status === "waiting").length : null;
  const mine = me?.businesses.find((b) => b.id === biz.id);
  const email = mine?.channels.find((c) => c.kind === "email");
  const wa = mine?.channels.find((c) => c.kind === "whatsapp");

  const steps = [
    { done: true, label: "Set your own password", href: "/app/settings" },
    { done: Boolean(email?.active), label: "Switch on email", href: "/app/settings#channels" },
    { done: Boolean(wa?.active), label: "WhatsApp number connected by Krasis", href: "/app/settings#channels" },
    { done: Boolean(automations?.some((a) => a.active)), label: "Turn on your first automation", href: "/app/automations" },
    { done: twoStep, label: "Two-step sign-in (recommended)", href: "/app/settings#security" },
  ];
  const left = steps.filter((s) => !s.done).length;

  return (
    <Page>
      <ScreenHeader
        label={new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" }).format(new Date())}
        title={`${greeting()}, ${account.displayName?.split(" ")[0] || biz.name}`}
        sub={`Here's what's happening at ${biz.name}.`}
      />

      <Reveal i={0} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Unread" value={unread} href="/app/inbox" icon={Inbox} tone="accent" />
        <Stat label="Waiting for you" value={waiting} href="/app/approvals" icon={CheckCircle2} tone="accent" />
        <Stat label="Customers" value={customers ? customers.length : null} href="/app/customers" icon={Users} />
        <Stat label="Sent this week" value={sent} href="/app/inbox" icon={Send} />
      </Reveal>

      {showEarnings && (
        <Reveal i={1} className="mt-3">
          <EarningsCard businessId={biz.id} />
        </Reveal>
      )}

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Reveal i={1}>
          <Card className="h-full">
            <CardHead title="Latest conversations" action={<Link href="/app/inbox" className="flex items-center gap-1 text-12 text-accent-text hover:underline">Inbox <ArrowRight className="size-3" /></Link>} />
            {conversations === null ? (
              <p className="py-6 text-center text-12 text-ink-3">Loading…</p>
            ) : conversations.length === 0 ? (
              <p className="py-6 text-center text-13 text-ink-2">No conversations yet. When customers email or WhatsApp you, they show up here.</p>
            ) : (
              <ul className="-mx-1.5">
                {conversations.slice(0, 6).map((c) => (
                  <li key={c.id}>
                    <Link href="/app/inbox" className="flex items-center gap-2.5 rounded-[9px] px-1.5 py-2 hover:bg-white/[0.04]">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/[0.07] text-ink-2">{c.channel === "email" ? <Mail className="size-3.5" /> : <MessageCircle className="size-3.5" />}</span>
                      <span className="min-w-0 flex-1">
                        <span className={cn("block truncate text-13", c.unread ? "font-semibold text-ink" : "text-ink")}>{contactLabel(c.contact)}</span>
                        <span className="block truncate text-12 text-ink-2">{c.preview ?? c.subject ?? ""}</span>
                      </span>
                      <span className="shrink-0 text-11 text-ink-3">{shortWhen(c.last_message_at)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </Reveal>

        <div className="grid content-start gap-3">
          {left > 0 && (
            <Reveal i={2}>
              <Card>
                <CardHead title="Finish setting up" meta={`${steps.length - left} of ${steps.length} done`} />
                <ul className="space-y-1">
                  {steps.map((s) => (
                    <li key={s.label}>
                      <Link href={s.href} className="flex items-center gap-2.5 rounded-[8px] px-1 py-1.5 text-13 hover:bg-white/[0.04]">
                        <span className={cn("grid size-[18px] shrink-0 place-items-center rounded-full", s.done ? "bg-success text-[#0a0a0b]" : "shadow-[inset_0_0_0_1.5px_rgb(var(--k1-fg)/0.25)]")}>
                          {s.done && <Check className="size-3" strokeWidth={3} />}
                        </span>
                        <span className={s.done ? "text-ink-3 line-through decoration-white/20" : "text-ink"}>{s.label}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            </Reveal>
          )}
          <Reveal i={3}>
            <Card>
              <CardHead title="Automations" meta={automations ? `${automations.filter((a) => a.active).length} on` : undefined} action={<Link href="/app/automations" className="flex items-center gap-1 text-12 text-accent-text hover:underline">Open <ArrowRight className="size-3" /></Link>} />
              {runs && runs.length > 0 ? (
                <ul className="space-y-2">
                  {runs.slice(0, 5).map((r) => (
                    <li key={r.id} className="flex items-start gap-2 text-12">
                      <Repeat className="mt-0.5 size-3.5 shrink-0 text-ink-3" />
                      <span className="min-w-0 flex-1 text-ink-2">
                        <span className="text-ink">{r.automation?.name ?? "Automation"}</span> → {contactLabel(r.contact)} ·{" "}
                        <span className={r.status === "sent" ? "text-success" : r.status === "waiting" ? "text-accent-text" : r.status === "failed" ? "text-danger" : "text-ink-3"}>
                          {r.status === "waiting" ? "waiting for you" : r.status}
                        </span>
                      </span>
                      <span className="shrink-0 text-ink-3">{shortWhen(r.created_at)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-13 text-ink-2">Nothing has run yet. Turn one on and it starts working the next time a customer writes.</p>
              )}
            </Card>
          </Reveal>
          {left === 0 && (
            <Reveal i={4}>
              <p className="flex items-center gap-2 px-1 text-12 text-ink-3">
                <ShieldCheck className="size-3.5" /> All set up. Two-step sign-in is on.
              </p>
            </Reveal>
          )}
        </div>
      </div>
    </Page>
  );
}

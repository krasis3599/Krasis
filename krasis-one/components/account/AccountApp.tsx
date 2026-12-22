"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CheckCircle2, ChevronRight, Coins, Download, Eye, Home, Inbox, LifeBuoy, Lock, LogOut, MoreHorizontal, Repeat, Settings, Users, type LucideIcon } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { Glass } from "@/components/glass/Glass";
import { GlassButton } from "@/components/glass/GlassButton";
import { TabBar } from "@/components/glass/TabBar";
import { AcceptStep, AuthFrame, CodeStep, JoinStep, NoteStep, SetPasswordStep, SignInStep } from "@/components/account/AuthScreens";
import { LiveInbox } from "@/components/app/live/LiveInbox";
import { LiveHome } from "@/components/account/LiveHome";
import { LiveEarnings } from "@/components/account/LiveEarnings";
import { LiveCustomers } from "@/components/account/LiveCustomers";
import { LiveAutomations, LiveApprovals } from "@/components/account/LiveAutomations";
import { AccountSettings } from "@/components/account/AccountSettings";
import { AccountHelp } from "@/components/account/AccountHelp";
import { useSupportUnread } from "@/components/account/LiveSupport";
import { useToast } from "@/components/glass/Toast";
import { useInstall } from "@/lib/install";
import { useAccount, type AccountInfo, type BrandInfo, type Seat } from "@/lib/live/account";
import { makePerms, PermsContext, type Perms } from "@/lib/live/seat";
import type { Area, Feature } from "@/lib/plans";
import { useRuns } from "@/lib/live/data";
import { usePrefs } from "@/lib/store/prefs";
import { useUI } from "@/lib/store/ui";
import { BASE } from "@/lib/base";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/cn";

/** Signed out after this long with no taps, clicks or keys (the session is dropped on this device). */
const IDLE_MS = 30 * 60_000;

type Item = { id: string; label: string; icon: LucideIcon; blurb: string; area?: Area; needs?: Feature[]; ownerOnly?: boolean };
export const accountNav: Item[] = [
  { id: "home", label: "Home", icon: Home, blurb: "Your brand at a glance" },
  { id: "revenue", label: "Earnings", icon: Coins, blurb: "Orders and payments coming in", needs: ["earnings"], ownerOnly: true },
  { id: "inbox", label: "Inbox", icon: Inbox, blurb: "Email and WhatsApp conversations", area: "inbox", needs: ["email", "whatsapp", "mailboxes"] },
  { id: "approvals", label: "Approvals", icon: CheckCircle2, blurb: "Messages waiting for your OK", area: "automations", needs: ["automations"] },
  { id: "customers", label: "Customers", icon: Users, blurb: "Everyone who's been in touch", area: "customers" },
  { id: "automations", label: "Automations", icon: Repeat, blurb: "Messages that send themselves", area: "automations", needs: ["automations"] },
  { id: "settings", label: "Settings", icon: Settings, blurb: "Account, security and channels" },
  { id: "help", label: "Support", icon: LifeBuoy, blurb: "Talk to Krasis, and how it works" },
];

/**
 * The real Krasis One app: invite-only sign-in, first-time password, optional two-step
 * code, then the brand's own live data. Nothing renders until the server says who you are.
 */
export function AccountApp() {
  const state = useAccount((s) => s.state);
  const refresh = useAccount((s) => s.refresh);
  const signIn = useAccount((s) => s.signIn);
  const verifyCode = useAccount((s) => s.verifyCode);
  const setPassword = useAccount((s) => s.setPassword);
  const signOut = useAccount((s) => s.signOut);
  const accept = useAccount((s) => s.accept);
  const join = useAccount((s) => s.join);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    void Promise.resolve(usePrefs.persist.rehydrate());
    void refresh();
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register(`${BASE}/sw.js`, { scope: `${BASE}/` }).catch(() => {});
    }
  }, [refresh]);

  useIdleSignOut(state.phase === "ready" || state.phase === "set_password" || state.phase === "needs_code" || state.phase === "accept", () => signOut("You were signed out after 30 minutes without activity."));

  if (state.phase === "ready") return <AccountShell account={state.account} business={state.business} seat={state.seat} />;

  return (
    <AuthFrame>
      {state.phase === "loading" && <NoteStep key="loading" id="loading" title="One moment…" />}
      {state.phase === "off" && (
        <NoteStep
          key="off"
          id="off"
          title="Can't reach Krasis One"
          text={state.reason}
          action={
            <GlassButton variant="primary" size="md" onClick={() => void refresh()}>
              Try again
            </GlassButton>
          }
        />
      )}
      {state.phase === "signed_out" && !joining && <SignInStep key="sign-in" onSignIn={signIn} notice={state.notice} onJoin={() => setJoining(true)} />}
      {state.phase === "signed_out" && joining && (
        <JoinStep
          key="join"
          onBack={() => setJoining(false)}
          onJoin={async (b) => {
            await join(b);
            setJoining(false);
          }}
        />
      )}
      {state.phase === "accept" && <AcceptStep key="accept" versions={state.versions} again={state.again} onAccept={accept} onCancel={() => void signOut()} />}
      {state.phase === "needs_code" && <CodeStep key="code" onVerify={verifyCode} onCancel={() => void signOut()} />}
      {state.phase === "set_password" && <SetPasswordStep key="set" account={state.account} business={state.business} onSave={(n) => setPassword(n)} onCancel={() => void signOut()} />}
    </AuthFrame>
  );
}

function useIdleSignOut(on: boolean, onIdle: () => void) {
  const last = useRef(0);
  const cb = useRef(onIdle);
  useEffect(() => {
    cb.current = onIdle;
  });
  useEffect(() => {
    if (!on) return;
    last.current = Date.now();
    const bump = () => (last.current = Date.now());
    const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    for (const e of events) window.addEventListener(e, bump, { passive: true });
    const t = setInterval(() => {
      if (Date.now() - last.current > IDLE_MS) cb.current();
    }, 30_000);
    // Coming back to a tab that slept past the limit.
    const vis = () => document.visibilityState === "visible" && Date.now() - last.current > IDLE_MS && cb.current();
    document.addEventListener("visibilitychange", vis);
    return () => {
      for (const e of events) window.removeEventListener(e, bump);
      clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [on]);
}

const initials = (s: string) =>
  s
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "K";

function BrandMark({ name, size = 28 }: { name: string; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-[8px] bg-accent text-accent-ink" style={{ width: size, height: size, fontSize: size * 0.4 }} aria-hidden="true">
      <span className="font-semibold">{initials(name)}</span>
    </span>
  );
}

/** Why a section can't be opened: not in the brand's plan, or the owner hasn't given access. */
export function blockedFor(n: Item, p: Perms): "plan" | "access" | null {
  if (n.needs && !n.needs.some((f) => p.has(f))) return "plan";
  if (n.area && !p.can(n.area)) return "access";
  if (n.ownerOnly && !p.owner) return "access";
  return null;
}

function AccountShell({ account, business, seat }: { account: AccountInfo; business: BrandInfo | null; seat: Seat }) {
  const perms = useMemo(() => makePerms(seat, business?.features ?? []), [seat, business?.features]);
  const pathname = usePathname();
  const router = useRouter();
  const reduce = useReducedMotion();
  const immersive = useUI((s) => s.immersive);
  const signOut = useAccount((s) => s.signOut);
  const seg = pathname.split("/")[2];
  const section = seg === "more" || accountNav.some((n) => n.id === seg) ? seg! : "home";
  const meta = accountNav.find((n) => n.id === section) ?? { label: "More", blurb: "Everything else" };
  const approvalsOpen = perms.has("automations") && perms.can("automations");
  const runs = useRuns(approvalsOpen ? (business?.id ?? null) : null, 200);
  const waiting = (runs ?? []).filter((r) => r.status === "waiting").length;
  const toast = useToast();
  const { installed } = useInstall();
  const supportUnread = useSupportUnread(business?.id ?? null, (subject) =>
    toast.show({ title: "Krasis replied", detail: `${subject} · open Support to read it`, tone: "info", durationMs: 8000 }),
  );
  const brand = business?.name ?? "Krasis";

  // Unknown addresses (old demo links) land on Home.
  useEffect(() => {
    const seg = pathname.split("/")[2];
    if (seg && seg !== "more" && !accountNav.some((n) => n.id === seg)) router.replace("/app/home");
  }, [pathname, router]);

  if (!business)
    return (
      <AuthFrame>
        <NoteStep
          id="no-brand"
          title="No brand on this account yet"
          text="Ask Krasis to link your account to your brand."
          action={
            <GlassButton variant="secondary" size="md" leading={<LogOut />} onClick={() => void signOut()}>
              Sign out
            </GlassButton>
          }
        />
      </AuthFrame>
    );

  const item = accountNav.find((n) => n.id === section);
  const blocked = item ? blockedFor(item, perms) : null;
  const viewOnly = !blocked && item?.area && !perms.owner && perms.level(item.area) === "view";
  let screen: ReactNode;
  if (blocked) screen = <Locked why={blocked} label={meta.label} />;
  else switch (section) {
    case "inbox":
      screen = <LiveInbox biz={business} />;
      break;
    case "approvals":
      screen = <LiveApprovals biz={business} />;
      break;
    case "customers":
      screen = <LiveCustomers biz={business} />;
      break;
    case "automations":
      screen = <LiveAutomations biz={business} />;
      break;
    case "revenue":
      screen = <LiveEarnings biz={business} />;
      break;
    case "settings":
      screen = <AccountSettings account={account} business={business} />;
      break;
    case "help":
      screen = <AccountHelp businessId={business?.id ?? null} />;
      break;
    case "more":
      screen = <AccountMore brand={brand} username={account.username} onSignOut={() => void signOut()} perms={perms} supportUnread={supportUnread} />;
      break;
    default:
      screen = <LiveHome account={account} biz={business} />;
  }
  const visible = (id: string) => {
    const n = accountNav.find((x) => x.id === id);
    return !n || blockedFor(n, perms) !== "access";
  };
  const mobileTabs = ["home", "inbox", "approvals", "customers"].filter(visible);

  return (
    <PermsContext.Provider value={perms}>
      <motion.div
        initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={spring.gentle}
        className="k1-shell fixed inset-0 flex gap-2 lg:pr-[max(8px,env(safe-area-inset-right))] lg:pb-[max(8px,env(safe-area-inset-bottom))] lg:pl-[max(8px,env(safe-area-inset-left))]"
      >
        <Glass variant="window" radius={16} specular={false} className="h-full shrink-0 overflow-hidden max-lg:hidden">
          <nav className="k1-safe-top flex h-full w-[232px] flex-col px-3 pb-3" aria-label="Sections">
            <div className="flex h-14 items-center px-1.5">
              <Logo className="h-7" priority />
            </div>
            <div className="mb-3 flex items-center gap-2.5 rounded-[10px] bg-white/[0.04] p-2 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">
              <BrandMark name={brand} />
              <span className="min-w-0">
                <span className="block truncate text-13 font-medium text-ink">{brand}</span>
                <span className="block truncate text-11 text-ink-3">@{account.username}</span>
              </span>
            </div>
            <ul className="space-y-0.5">
              {accountNav.filter((n) => blockedFor(n, perms) !== "access").map((n) => {
                const on = n.id === section;
                const locked = blockedFor(n, perms) === "plan";
                const Icon = n.icon;
                const badge = n.id === "approvals" && waiting ? waiting : n.id === "help" && supportUnread ? supportUnread : undefined;
                return (
                  <li key={n.id} className="relative">
                    {on && <motion.span layoutId="acct-nav" className="absolute inset-0 rounded-[9px] bg-white/[0.08]" transition={spring.snappy} />}
                    <Link
                      href={`/app/${n.id}`}
                      aria-current={on ? "page" : undefined}
                      className={cn("relative flex h-8 items-center gap-2.5 rounded-[9px] px-2.5 text-13 outline-none focus-visible:outline-2 focus-visible:outline-accent", on ? "text-ink" : "text-ink-2 hover:bg-white/[0.04] hover:text-ink")}
                    >
                      <Icon className="size-4" strokeWidth={1.7} />
                      <span className="flex-1">{n.label}</span>
                      {locked && <Lock className="size-3.5 text-ink-3" aria-label="Not in your plan" />}
                      {badge && !locked && <span className="k1-num grid h-4.5 min-w-4.5 place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-ink">{badge}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-auto">
              {!installed && (
                <Link href="/download" className="mb-1 flex h-8 w-full items-center gap-2.5 rounded-[9px] px-2.5 text-13 text-ink-2 hover:bg-white/[0.04] hover:text-ink">
                  <Download className="size-4" strokeWidth={1.7} />
                  Install the app
                </Link>
              )}
              <button type="button" onClick={() => void signOut()} className="flex h-8 w-full items-center gap-2.5 rounded-[9px] px-2.5 text-13 text-ink-2 hover:bg-white/[0.04] hover:text-ink">
                <LogOut className="size-4" strokeWidth={1.7} />
                Sign out
              </button>
            </div>
          </nav>
        </Glass>

        <Glass variant="window" radius={16} specular={false} className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden max-lg:!rounded-none">
          <header className="k1-safe-top flex h-12 shrink-0 items-center gap-2 border-b border-white/[0.06] pr-3 pl-5 max-lg:hidden">
            <p className="text-13 font-semibold text-ink">{meta.label}</p>
            <p className="truncate text-12 text-ink-3">· {meta.blurb}</p>
            {viewOnly && (
              <span className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2 py-0.5 text-11 text-ink-2">
                <Eye className="size-3" /> View only
              </span>
            )}
          </header>
          {!immersive && (
            <header className="flex shrink-0 items-center gap-2 border-b border-white/[0.06] px-4 pt-[max(10px,env(safe-area-inset-top))] pb-2.5 lg:hidden">
              <Link href="/app/home" aria-label="Home" className="mr-auto">
                <Logo className="h-[28px]" priority />
              </Link>
              <Link href="/app/settings" aria-label={`${brand} settings`}>
                <BrandMark name={brand} size={30} />
              </Link>
            </header>
          )}
          <main id="content" className="k1-scroll relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={section}
                className="h-full"
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={spring.soft}
              >
                {viewOnly && (
                  <p className="flex items-center justify-center gap-1.5 border-b border-white/[0.06] px-4 py-2 text-12 text-ink-2 lg:hidden">
                    <Eye className="size-3.5" /> View only. Ask the owner if you need to make changes.
                  </p>
                )}
                {screen}
              </motion.div>
            </AnimatePresence>
          </main>
        </Glass>
      </motion.div>

      {!immersive && (
        <div className="lg:hidden">
          <TabBar
            value={mobileTabs.includes(section) ? section : "more"}
            onChange={(v) => router.push(`/app/${v}`)}
            items={[
              { value: "home", label: "Home", icon: <Home /> },
              { value: "inbox", label: "Inbox", icon: <Inbox /> },
              { value: "approvals", label: "Approvals", icon: <CheckCircle2 />, badge: waiting || undefined },
              { value: "customers", label: "Customers", icon: <Users /> },
              { value: "more", label: "More", icon: <MoreHorizontal />, badge: supportUnread || undefined },
            ].filter((t) => t.value === "more" || mobileTabs.includes(t.value))}
          />
        </div>
      )}
    </PermsContext.Provider>
  );
}

/** A calm, final-looking state for a section the brand's plan doesn't include (or the owner closed). */
function Locked({ why, label }: { why: "plan" | "access"; label: string }) {
  const reduce = useReducedMotion();
  return (
    <div className="grid h-full place-items-center px-6 py-16">
      <motion.div initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={spring.gentle} className="max-w-[360px] text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-[14px] bg-white/[0.05] text-ink-2 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.1)]">
          <Lock className="size-5" strokeWidth={1.7} />
        </span>
        <p className="k1-serif mt-5 text-[30px] leading-tight text-ink">{why === "plan" ? `${label} isn't in your plan` : `You don't have access to ${label}`}</p>
        <p className="mt-2 text-13 text-ink-2">
          {why === "plan" ? "Krasis can add it to your brand. Get in touch and we'll switch it on." : "Your owner decides what each person on the team can open. Ask them if you need it."}
        </p>
      </motion.div>
    </div>
  );
}

/** Phone "More" tab: the sections that don't fit in the tab bar. */
function AccountMore({ brand, username, onSignOut, perms, supportUnread }: { brand: string; username: string; onSignOut: () => void; perms: Perms; supportUnread: number }) {
  const { installed } = useInstall();
  return (
    <div className="mx-auto w-full max-w-[640px] px-4 pt-5 pb-44">
      <div className="mb-5 flex items-center gap-3">
        <BrandMark name={brand} size={44} />
        <div className="min-w-0">
          <p className="k1-serif truncate text-[28px] leading-none text-ink">{brand}</p>
          <p className="mt-1 text-12 text-ink-3">@{username}</p>
        </div>
      </div>
      <ul className="k1-surface divide-y divide-white/[0.06] overflow-hidden p-0">
        {accountNav
          .filter((n) => !["home", "inbox", "approvals", "customers"].includes(n.id) && blockedFor(n, perms) !== "access")
          .map((n) => {
            const Icon = n.icon;
            return (
              <li key={n.id}>
                <Link href={`/app/${n.id}`} className="flex items-center gap-3 px-4 py-3.5 hover:bg-white/[0.04]">
                  <Icon className="size-[18px] text-ink-2" strokeWidth={1.7} />
                  <span className="flex-1">
                    <span className="block text-14 text-ink">{n.label}</span>
                    <span className="block text-12 text-ink-3">{n.blurb}</span>
                  </span>
                  {n.id === "help" && supportUnread > 0 && (
                    <span className="k1-num grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-11 font-semibold text-accent-ink" aria-label={`${supportUnread} new ${supportUnread === 1 ? "reply" : "replies"} from Krasis`}>
                      {supportUnread}
                    </span>
                  )}
                  <ChevronRight className="size-4 text-ink-3" />
                </Link>
              </li>
            );
          })}
        {!installed && (
          <li>
            <Link href="/download" className="flex items-center gap-3 px-4 py-3.5 hover:bg-white/[0.04]">
              <Download className="size-[18px] text-ink-2" strokeWidth={1.7} />
              <span className="flex-1">
                <span className="block text-14 text-ink">Install the app</span>
                <span className="block text-12 text-ink-3">Your own Krasis One icon on this phone</span>
              </span>
              <ChevronRight className="size-4 text-ink-3" />
            </Link>
          </li>
        )}
        <li>
          <button type="button" onClick={onSignOut} className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-white/[0.04]">
            <LogOut className="size-[18px] text-ink-2" strokeWidth={1.7} />
            <span className="text-14 text-ink">Sign out</span>
          </button>
        </li>
      </ul>
    </div>
  );
}

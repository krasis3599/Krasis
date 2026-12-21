"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  CalendarDays,
  ChevronLeft,
  Clock3,
  Hand,
  Mic,
  Search,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import { Avatar } from "@/components/glass/Avatar";
import { GlassButton } from "@/components/glass/GlassButton";
import { Segmented } from "@/components/glass/Segmented";
import { Tooltip } from "@/components/glass/Tooltip";
import { AgentAvatar } from "@/components/app/AgentAvatar";
import { time12 } from "@/components/app/ui";
import { useDemo } from "@/lib/store/demo";
import { useUI } from "@/lib/store/ui";
import { send } from "@/lib/agent-sim/runner";
import type { Conversation, Lang, Msg } from "@/lib/mock/emberOak";
import { inr } from "@/lib/format/money";
import { useMounted } from "@/lib/hooks/useMounted";
import { useMediaQuery } from "@/lib/hooks/useMediaQuery";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { LiveInbox } from "@/components/app/live/LiveInbox";
import { pick } from "@/lib/tenant";

const langLabel: Record<Lang, string> = {
  en: "English",
  hi: "Hindi",
  mr: "Marathi",
  hinglish: "Hinglish",
};
const langShort: Record<Lang, string> = {
  en: "EN",
  hi: "HI",
  mr: "MR",
  hinglish: "HI·EN",
};

/** What Krasis One would suggest the owner say, per conversation. */
const drafts: Record<string, string> = pick<Record<string, string>>({
  "c-kabir":
    "So sorry, Kabir — your cold brew is coming out to you right now, and it's on the house today.",
  "c-sachin":
    "नक्की! उद्या संध्याकाळी 7 वाजता 4 जणांसाठी टेबल ठेवलं आहे. पार्किंग मागच्या बाजूला आहे.",
  "c-priya": "See you Sunday, Priya! Your window table is ready from 11.",
  "c-ananya": "Cake's in the oven tomorrow afternoon — see you at 7, Ananya!",
  "c-farah": "हाँ, और हमारी vegan banana bread आज ताज़ा बनी है — आइए ज़रूर!",
}, {
  "c-kabir": "On it, Kunal. Dev is compressing the opening video and lazy-loading the rest today — I'll send a mobile preview by 7 pm, well before Thursday.",
  "c-sachin": "नक्की! आज संध्याकाळी 7 वाजता कॉल करतो. तुमच्या दुकानाचे काही फोटो WhatsApp वर पाठवा.",
  "c-priya": "See you at 6, Meher! Bring two or three websites you love — it helps us get your taste.",
  "c-ananya": "Got it, thank you Neha! Kickoff tomorrow at 3 — I'll share a short brief form tonight.",
  "c-farah": "जी, और आप चाहें तो आज ही 20 मिनट की डिस्कवरी कॉल बुक कर सकते हैं।",
});
const customerReplies: Record<string, string> = pick<Record<string, string>>({
  "c-kabir": "Okay, got it. Thanks for sorting it quickly 🙏",
  "c-sachin": "धन्यवाद! भेटू उद्या.",
  "c-ananya": "Perfect, thank you!! 🎉",
  "c-farah": "बहुत बढ़िया, शुक्रिया!",
}, {
  "c-kabir": "That's a relief. Thanks Arrth 🙏",
  "c-sachin": "धन्यवाद! भेटू संध्याकाळी.",
  "c-ananya": "Perfect, thank you!! ✨",
  "c-farah": "ठीक है, कल बात करते हैं। शुक्रिया!",
});

type Filter = "all" | "you" | "bot";

function windowLabel(min: number) {
  if (min <= 0) return "Window closed";
  const h = Math.floor(min / 60);
  return h >= 1 ? `${h}h left to reply` : `${min}m left to reply`;
}

function WindowChip({ min }: { min: number }) {
  const open = min > 0;
  return (
    <Tooltip
      content={
        open
          ? "WhatsApp lets you reply freely for 24 hours after the customer's last message."
          : "After 24 hours, only pre-approved templates can be sent."
      }
    >
      <span
        className={cn(
          "k1-num inline-flex h-6 items-center gap-1 rounded-full px-2 text-11 font-medium ring-1 ring-inset",
          open
            ? "bg-success-tint text-success ring-success/20"
            : "bg-warning-tint text-warning ring-warning/20",
        )}
      >
        <Clock3 className="size-3" />
        {windowLabel(min)}
      </span>
    </Tooltip>
  );
}

/* ───────────────────────── list ───────────────────────── */

function ConversationList({
  list,
  active,
  onPick,
}: {
  list: Conversation[];
  active: string | null;
  onPick: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const shown = list.filter(
    (c) =>
      (filter === "all" || c.status === filter) &&
      (!q ||
        c.name.toLowerCase().includes(q.toLowerCase()) ||
        c.messages.some((m) => m.text.toLowerCase().includes(q.toLowerCase()))),
  );
  const needYou = list.filter((c) => c.status === "you").length;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 space-y-2.5 px-3 pt-[max(14px,env(safe-area-inset-top))] pb-2.5 lg:pt-3.5">
        <div className="flex items-baseline justify-between px-1">
          <h1 className="k1-serif text-32 leading-none text-ink">Inbox</h1>
          <Link href="/app/inbox?live=1" className="k1-label hover:text-ink" title="Real email and WhatsApp">Demo · Live inbox →</Link>
        </div>
        <label className="flex h-8 items-center gap-2 rounded-[10px] bg-white/[0.05] px-2.5 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)] focus-within:shadow-[inset_0_0_0_1px_var(--k1-accent)]">
          <Search className="size-3.5 text-ink-3" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search people and messages"
            aria-label="Search conversations"
            className="h-full min-w-0 flex-1 bg-transparent text-13 text-ink outline-none placeholder:text-ink-3"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label="Clear search"
              className="text-ink-3 hover:text-ink"
            >
              <X className="size-3.5" />
            </button>
          )}
        </label>
        <Segmented
          size="sm"
          fullWidth
          ariaLabel="Filter conversations"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            {
              value: "you",
              label: needYou ? `Needs you · ${needYou}` : "Needs you",
            },
            { value: "bot", label: "Krasis One" },
          ]}
        />
      </div>
      <ul
        className="k1-scroll min-h-0 flex-1 overflow-y-auto px-2 pb-3 max-lg:pb-36"
        role="listbox"
        aria-label="Conversations"
      >
        {shown.length === 0 && (
          <li className="px-3 py-8 text-center text-12 text-ink-3">
            No conversations match.
          </li>
        )}
        {shown.map((c) => {
          const last = c.messages[c.messages.length - 1];
          const sel = c.id === active;
          return (
            <li key={c.id} role="option" aria-selected={sel}>
              <button
                type="button"
                onClick={() => onPick(c.id)}
                className={cn(
                  "relative flex w-full items-start gap-2.5 rounded-[10px] px-2.5 py-2 text-left outline-none focus-visible:shadow-[inset_0_0_0_1px_var(--k1-accent)]",
                  sel ? "bg-white/[0.08]" : "hover:bg-white/[0.04]",
                )}
              >
                <Avatar
                  name={c.name}
                  size="sm"
                  status={c.status === "you" ? "online" : undefined}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate text-13",
                        c.unread
                          ? "font-semibold text-ink"
                          : "font-medium text-ink",
                      )}
                    >
                      {c.name}
                    </span>
                    <span className="k1-num shrink-0 text-11 text-ink-3">
                      {c.lastAt}
                    </span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5">
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate text-12",
                        c.unread ? "text-ink-2" : "text-ink-3",
                      )}
                    >
                      {last?.from === "bot"
                        ? "Krasis One: "
                        : last?.from === "owner"
                          ? "You: "
                          : ""}
                      {last?.text}
                    </span>
                    {c.unread > 0 && (
                      <span className="k1-num grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-ink">
                        {c.unread}
                      </span>
                    )}
                  </span>
                  <span className="mt-1 flex items-center gap-1.5 text-[10px] font-medium tracking-[0.06em] text-ink-3 uppercase">
                    <span>{langShort[c.lang]}</span>
                    {c.status === "you" && (
                      <span className="text-accent-text">
                        · You’re handling
                      </span>
                    )}
                    {c.tags.includes("Blocked attempt") && (
                      <span className="text-danger">· Blocked</span>
                    )}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ───────────────────────── thread ───────────────────────── */

function Bubble({ m, first }: { m: Msg; first: boolean }) {
  const mine = m.from !== "customer";
  return (
    <motion.div
      layout="position"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring.soft}
      className={cn(
        "flex flex-col",
        mine ? "items-end" : "items-start",
        first ? "mt-3" : "mt-1",
      )}
    >
      {first && m.from !== "customer" && (
        <span className="k1-label mb-1 flex items-center gap-1">
          {m.from === "bot" ? <>Krasis One</> : <>You</>}
        </span>
      )}
      <div
        className={cn(
          "max-w-[min(78%,520px)] rounded-[14px] px-3 py-2 text-13 leading-relaxed",
          m.from === "customer" && "rounded-bl-[5px] bg-white/[0.07] text-ink",
          m.from === "bot" &&
            "rounded-br-[5px] bg-white/[0.035] text-ink shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.09)]",
          m.from === "owner" &&
            "rounded-br-[5px] bg-[rgb(242_104_60/0.2)] text-ink shadow-[inset_0_0_0_1px_rgb(242_104_60/0.35)]",
        )}
      >
        {m.voice && (
          <span className="mb-1 flex items-center gap-1.5 text-11 text-ink-3">
            <Mic className="size-3" /> Voice note · transcribed
          </span>
        )}
        {m.text}
        <span className="k1-num ml-2 inline-block translate-y-0.5 text-[10px] text-ink-3">
          {m.time}
        </span>
      </div>
    </motion.div>
  );
}

function Typing() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className="mt-3 flex"
    >
      <span
        className="flex gap-1 rounded-[14px] rounded-bl-[5px] bg-white/[0.07] px-3 py-2.5"
        aria-label="Typing"
      >
        {[0, 1, 2].map((i) => (
          <motion.i
            key={i}
            className="size-1.5 rounded-full bg-ink-3"
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.15 }}
          />
        ))}
      </span>
    </motion.div>
  );
}

function Thread({
  c,
  onBack,
  showBack,
}: {
  c: Conversation;
  onBack: () => void;
  showBack: boolean;
}) {
  const setTakeOver = useDemo((s) => s.setTakeOver);
  const sendOwner = useDemo((s) => s.sendOwnerMessage);
  const receive = useDemo((s) => s.receiveMessage);
  const log = useDemo((s) => s.log);
  const setTalk = useUI((s) => s.setTalk);
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  const mine = c.status === "you";
  const closed = c.windowLeftMin <= 0;
  const blocked = c.tags.includes("Blocked attempt");

  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [c.messages.length, typing, c.id]);

  useLayoutEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [text]);

  function submit() {
    const t = text.trim();
    if (!t || !mine) return;
    sendOwner(c.id, t);
    setText("");
    const reply = customerReplies[c.id];
    if (reply) {
      setTimeout(() => setTyping(true), 900);
      setTimeout(() => {
        setTyping(false);
        receive(c.id, reply);
      }, 2800);
    }
  }

  function takeOver(on: boolean) {
    setTakeOver(c.id, on);
    log(
      on
        ? `You took over the chat with ${c.name}`
        : `Handed ${c.name} back to Krasis One`,
      "reply",
    );
    if (on) setTimeout(() => ta.current?.focus(), 50);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex shrink-0 items-center gap-2.5 border-b border-white/[0.06] px-3 py-2.5 max-lg:pt-[max(10px,env(safe-area-inset-top))]">
        {showBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to conversations"
            className="grid size-8 place-items-center rounded-[8px] text-ink-2 hover:bg-white/[0.07] hover:text-ink"
          >
            <ChevronLeft className="size-5" />
          </button>
        )}
        <Avatar name={c.name} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-13 font-semibold text-ink">{c.name}</p>
          <p className="truncate text-11 text-ink-3">
            {langLabel[c.lang]} · {c.visits ? `${c.visits} ${pick("visits", c.visits === 1 ? "project" : "projects")}` : pick("New", "New lead")} ·{" "}
            {mine
              ? "You're replying"
              : closed
                ? "Closed"
                : "Krasis One is replying"}
          </p>
        </div>
        <span className="max-sm:hidden">
          <WindowChip min={c.windowLeftMin} />
        </span>
        {!closed && !blocked && (
          <motion.button
            type="button"
            layout
            onClick={() => takeOver(!mine)}
            aria-pressed={mine}
            transition={spring.snappy}
            whileTap={{ scale: 0.97 }}
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-[9px] px-2.5 text-12 font-medium",
              mine
                ? "bg-white/[0.08] text-ink shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.1)] hover:bg-white/[0.12]"
                : "bg-accent text-accent-ink hover:bg-accent-300",
            )}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={mine ? "back" : "take"}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={spring.snappy}
                className="inline-flex items-center gap-1.5"
              >
                {mine ? (
                  <AgentAvatar size={14} />
                ) : (
                  <Hand className="size-3.5" />
                )}
                {mine ? "Hand back" : "Take over"}
              </motion.span>
            </AnimatePresence>
          </motion.button>
        )}
      </header>

      <div
        ref={scroller}
        className="k1-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-4"
      >
        <p className="k1-label mt-4 text-center">Today</p>
        {blocked && (
          <div className="mx-auto mt-3 flex max-w-md items-start gap-2 rounded-[10px] bg-danger-tint px-3 py-2 text-12 text-ink-2 shadow-[inset_0_0_0_1px_rgb(227_138_121/0.25)]">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-danger" />
            <span>
              Krasis One refused a request for customer data and closed this
              chat. No information was shared.
            </span>
          </div>
        )}
        {c.messages.map((m, i) => (
          <Bubble
            key={m.id}
            m={m}
            first={i === 0 || c.messages[i - 1]?.from !== m.from}
          />
        ))}
        <AnimatePresence>{typing && <Typing />}</AnimatePresence>
      </div>

      <div className="shrink-0 border-t border-white/[0.06] p-2.5 max-lg:pb-[max(10px,env(safe-area-inset-bottom))]">
        {closed ? (
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 py-1">
            <p className="text-12 text-ink-2">
              {blocked
                ? "This chat is closed."
                : "The 24-hour window has closed. Only an approved template can go out now."}
            </p>
            {!blocked && (
              <GlassButton
                size="sm"
                variant="secondary"
                leading={<Sparkles />}
                onClick={() => {
                  setTalk(true);
                  void send(
                    `Send ${c.name.split(" ")[0]} a thank-you template`,
                  );
                }}
              >
                Ask for a template
              </GlassButton>
            )}
          </div>
        ) : mine ? (
          <form
            className="flex items-end gap-2 rounded-[12px] bg-white/[0.05] p-1.5 pl-3 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)] focus-within:shadow-[inset_0_0_0_1px_rgb(242_104_60/0.55)]"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <textarea
              ref={ta}
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              placeholder={`Reply to ${c.name.split(" ")[0]}…`}
              aria-label={`Reply to ${c.name}`}
              className="min-h-7 flex-1 resize-none bg-transparent py-1 text-13 text-ink outline-none placeholder:text-ink-3"
            />
            {drafts[c.id] && !text && (
              <Tooltip content="Draft a reply for me">
                <button
                  type="button"
                  onClick={() => {
                    setText(drafts[c.id]!);
                    ta.current?.focus();
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-[8px] px-2 text-12 text-ink-2 hover:bg-white/[0.07] hover:text-ink"
                >
                  <Sparkles className="size-3.5" /> Suggest
                </button>
              </Tooltip>
            )}
            <button
              type="submit"
              disabled={!text.trim()}
              aria-label="Send"
              className="grid size-7 place-items-center rounded-[8px] bg-accent text-accent-ink transition-opacity disabled:opacity-30"
            >
              <ArrowUp className="size-4" />
            </button>
          </form>
        ) : (
          <div className="flex items-center gap-2.5 px-1 py-1">
            <AgentAvatar size={20} />
            <p className="min-w-0 flex-1 text-12 text-ink-2">
              Krasis One is replying in {langLabel[c.lang]}. Take over to type
              yourself.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────── customer panel ───────────────────────── */

function CustomerPanel({ c }: { c: Conversation }) {
  const bookings = useDemo((s) => s.bookings);
  const setTalk = useUI((s) => s.setTalk);
  const first = c.name.split(" ")[0] ?? c.name;
  const booking = bookings.find(
    (b) =>
      b.name.split(" ")[0] === first &&
      b.status !== "done" &&
      b.status !== "no-show",
  );
  if (c.tags.includes("Blocked attempt")) {
    return (
      <div className="p-4">
        <p className="k1-label">Unknown number</p>
        <p className="mt-2 text-12 text-ink-2">
          {pick("No customer record. Krasis One never shares other customers’ details,", "No client record. Krasis One never shares other clients’ details,")}
          whatever the request.
        </p>
      </div>
    );
  }
  const rows: [string, string][] = [
    [pick("Visits", "Projects"), c.visits ? String(c.visits) : pick("First time", "None yet")],
    [pick("Spent with you", "Billed so far"), c.ltv ? inr(c.ltv) : "—"],
    ["Language", langLabel[c.lang]],
    ["Marketing", c.consent ? "Opted in" : "Not opted in"],
  ];
  return (
    <div className="k1-scroll h-full overflow-y-auto p-4">
      <div className="flex flex-col items-center text-center">
        <Avatar name={c.name} size="lg" />
        <p className="mt-2 text-14 font-semibold text-ink">{c.name}</p>
        <div className="mt-1.5 flex flex-wrap justify-center gap-1">
          {c.tags.map((t) => (
            <span
              key={t}
              className={cn(
                "rounded-full px-2 py-0.5 text-11",
                t === "Needs you"
                  ? "bg-accent-tint text-accent-text"
                  : "bg-white/[0.06] text-ink-2",
              )}
            >
              {t}
            </span>
          ))}
        </div>
      </div>
      <dl className="mt-4 divide-y divide-white/[0.06] border-y border-white/[0.06]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between py-2">
            <dt className="text-12 text-ink-3">{k}</dt>
            <dd className="k1-num text-12 text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      {booking && (
        <Link
          href="/app/bookings"
          className="mt-3 flex items-center gap-2.5 rounded-[10px] bg-white/[0.04] p-2.5 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)] hover:bg-white/[0.07]"
        >
          <CalendarDays className="size-4 text-accent-text" />
          <span className="min-w-0 flex-1">
            <span className="block text-12 font-medium text-ink">
              {pick(`Table for ${booking.party}`, "Meeting")} · {time12(booking.time)}
            </span>
            <span className="block text-11 text-ink-3">
              {booking.table} · {booking.status}
            </span>
          </span>
        </Link>
      )}
      <div className="mt-3 grid gap-1.5">
        <GlassButton
          size="sm"
          variant="secondary"
          className="w-full"
          onClick={() => {
            setTalk(true);
            void send(`Send ${first} a 10% thank-you offer`);
          }}
        >
          Send an offer
        </GlassButton>
      </div>
    </div>
  );
}

/* ───────────────────────── screen ───────────────────────── */

export function InboxScreen() {
  const params = useSearchParams();
  if (params.get("live") === "1") return <LiveInbox />;
  return <DemoInbox />;
}

function DemoInbox() {
  const conversations = useDemo((s) => s.conversations);
  const markRead = useDemo((s) => s.markRead);
  const setImmersive = useUI((s) => s.setImmersive);
  const mounted = useMounted();
  const wide = useMediaQuery("(min-width: 768px)", true);
  const router = useRouter();
  const params = useSearchParams();
  const requested = params.get("c");
  const list = useMemo(() => conversations, [conversations]);
  const activeId =
    requested && list.some((c) => c.id === requested)
      ? requested
      : wide
        ? (list.find((c) => c.status === "you")?.id ?? list[0]?.id ?? null)
        : null;
  const active = list.find((c) => c.id === activeId) ?? null;

  useEffect(() => {
    if (mounted && active?.unread) markRead(active.id);
  }, [mounted, active?.id, active?.unread, markRead]);

  useEffect(() => {
    setImmersive(!wide && !!active);
    return () => setImmersive(false);
  }, [wide, active, setImmersive]);

  const choose = (id: string | null) =>
    router.replace(id ? `/app/inbox?c=${id}` : "/app/inbox", { scroll: false });

  return (
    <div className="flex h-full min-h-0">
      <section
        className={cn(
          "h-full min-h-0 w-full shrink-0 md:w-[300px] md:border-r md:border-white/[0.06]",
          active && "max-md:hidden",
        )}
        aria-label="Conversations"
      >
        <ConversationList list={list} active={activeId} onPick={choose} />
      </section>
      <AnimatePresence mode="wait" initial={false}>
        {active ? (
          <motion.section
            key={active.id}
            initial={{ opacity: 0, x: wide ? 0 : 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
            transition={{ ...spring.snappy, opacity: { duration: 0.15 } }}
            className="h-full min-h-0 min-w-0 flex-1"
            aria-label={`Conversation with ${active.name}`}
          >
            <Thread c={active} showBack={!wide} onBack={() => choose(null)} />
          </motion.section>
        ) : (
          <div className="grid flex-1 place-items-center max-md:hidden">
            <p className="k1-serif text-24 text-ink-3">Pick a conversation.</p>
          </div>
        )}
      </AnimatePresence>
      {active && (
        <aside
          className="h-full w-[248px] shrink-0 border-l border-white/[0.06] max-xl:hidden"
          aria-label={pick("Customer", "Client")}
        >
          <CustomerPanel c={active} />
        </aside>
      )}
    </div>
  );
}

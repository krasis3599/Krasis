"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, Check, ChevronDown, ChevronLeft, RotateCcw } from "lucide-react";
import { Glass } from "@/components/glass/Glass";
import { GlassButton } from "@/components/glass/GlassButton";
import { AgentAvatar } from "@/components/app/AgentAvatar";
import { ChatCard } from "./ChatCards";
import { AgentGraph } from "./AgentGraph";
import { useDemo } from "@/lib/store/demo";
import { ensureOpener, send } from "@/lib/agent-sim/runner";
import { resetBrain } from "@/lib/ai/brain";
import { AskMenu } from "./AskMenu";
import type { ChatMessage } from "@/lib/agent-sim/types";
import { business } from "@/lib/mock/emberOak";
import { useMounted } from "@/lib/hooks/useMounted";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/cn";

function Steps({ m }: { m: ChatMessage }) {
  const [open, setOpen] = useState(false);
  const steps = m.steps ?? [];
  if (!steps.length) return null;
  const done = !m.running || steps.every((s) => s.done);
  if (!done)
    return (
      <div className="mb-2 rounded-[10px] bg-black/[0.18] p-2.5 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">
        <AgentGraph steps={steps} running compact />
      </div>
    );
  return (
    <div className="mb-1.5">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center gap-1.5 py-0.5 text-12 text-ink-3 hover:text-ink-2" aria-expanded={open}>
        <Check className="size-3 text-success" /> Worked through {steps.length} {steps.length === 1 ? "step" : "steps"}
        <ChevronDown className={cn("size-3 transition-transform", open && "rotate-180")} />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring.soft} className="overflow-hidden">
            <div className="mt-1.5 rounded-[10px] bg-black/[0.18] p-2.5 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">
              <AgentGraph steps={steps} compact />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function VoiceBubble({ seconds }: { seconds: number }) {
  const bars = [5, 9, 14, 8, 16, 12, 6, 15, 10, 17, 8, 12, 5, 9, 14, 6, 11, 8];
  return (
    <span className="mb-1 flex items-center gap-2">
      <span className="flex h-5 items-center gap-[2px]" aria-hidden="true">
        {bars.map((h, i) => (
          <i key={i} className="w-[2px] rounded-full bg-ink/70" style={{ height: h }} />
        ))}
      </span>
      <span className="k1-num text-11 text-ink-2">0:0{seconds}</span>
    </span>
  );
}

export function Message({ m, last, compact }: { m: ChatMessage; last: boolean; compact?: boolean }) {
  if (m.role === "owner")
    return (
      <motion.div layout="position" initial={{ opacity: 0, y: 10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={spring.snappy} className="flex justify-end">
        <div className="max-w-[78%] rounded-[14px] rounded-br-[5px] bg-[rgb(242_104_60/0.2)] px-3 py-2 text-14 leading-snug text-ink shadow-[inset_0_0_0_1px_rgb(242_104_60/0.32),inset_0_1px_0_rgb(var(--k1-fg)/0.08)]">
          {m.voice && <VoiceBubble seconds={m.voice.seconds} />}
          <span className={m.voice ? "block text-13 text-ink-2" : undefined}>{m.text}</span>
        </div>
      </motion.div>
    );
  return (
    <motion.div layout="position" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring.soft} className="flex gap-2.5">
      <AgentAvatar size={26} thinking={m.running && !m.streaming} className="mt-0.5" />
      <div className="min-w-0 flex-1" lang={m.lang === "hi" ? "hi" : m.lang === "mr" ? "mr" : undefined}>
        <Steps m={m} />
        {m.text && (
          <div className="inline-block max-w-full rounded-[14px] rounded-tl-[5px] bg-white/[0.06] px-3 py-2 text-14 leading-relaxed whitespace-pre-wrap text-ink shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08),inset_0_1px_0_rgb(var(--k1-fg)/0.07)]">
            {m.text}
            {m.streaming && <span className="ml-0.5 inline-block h-[1em] w-[2px] translate-y-[2px] animate-pulse rounded-full bg-accent" />}
          </div>
        )}
        {m.cards && m.cards.length > 0 && (
          <div className={cn("mt-2 space-y-2", compact ? "max-w-full" : "max-w-[520px]")}>
            {m.cards.map((c, i) => (
              <ChatCard key={i} card={c} msgId={m.id} idx={i} />
            ))}
          </div>
        )}
        {last && !compact && m.chips && m.chips.length > 0 && !m.running && <Chips chips={m.chips} />}
      </div>
    </motion.div>
  );
}

export function Chips({ chips, className }: { chips: string[]; className?: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring.soft, delay: 0.12 }} className={cn("mt-2 flex flex-wrap gap-1.5", className)}>
      {chips.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => void send(c)}
          className="h-7 rounded-full bg-white/[0.06] px-3 text-12 text-ink shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.1),inset_0_1px_0_rgb(var(--k1-fg)/0.08)] transition-colors hover:bg-white/[0.1] focus-visible:outline-2 focus-visible:outline-accent"
        >
          {c}
        </button>
      ))}
    </motion.div>
  );
}

function useAutoQuery() {
  const params = useSearchParams();
  const router = useRouter();
  const handled = useRef<string | null>(null);
  const q = params.get("q");
  useEffect(() => {
    if (!q || handled.current === q) return;
    handled.current = q;
    const t = setTimeout(() => {
      ensureOpener();
      void send(q);
      router.replace("/app/chat", { scroll: false });
    }, 60);
    return () => clearTimeout(t);
  }, [q, router]);
}

export function ChatScreen() {
  const mounted = useMounted();
  const chat = useDemo((s) => s.chat);
  const scroller = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(true);
  const busy = chat.some((m) => m.running);
  useAutoQuery();

  useEffect(() => {
    const t = setTimeout(() => ensureOpener(), 30);
    return () => clearTimeout(t);
  }, []);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stuck) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [chat, stuck]);

  const list = mounted ? chat : [];

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-12 shrink-0 items-center gap-2.5 border-b border-white/[0.06] px-4 max-lg:mt-[env(safe-area-inset-top)] max-lg:pl-2">
        <Link href="/app/home" aria-label="Back to Home" className="grid size-8 place-items-center rounded-[8px] text-ink-2 hover:bg-white/[0.07] hover:text-ink lg:hidden">
          <ChevronLeft className="size-5" />
        </Link>
        <AgentAvatar size={26} thinking={busy} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-13 font-semibold text-ink">Krasis One</p>
          <p className="truncate text-11 text-ink-3">{busy ? "Working on it…" : `Answers from ${business.short}'s own data`}</p>
        </div>
        <GlassButton
          variant="ghost"
          size="sm"
          disabled={busy}
          leading={<RotateCcw />}
          onClick={() => {
            useDemo.setState({ chat: [] });
            resetBrain();
            ensureOpener();
          }}
        >
          New chat
        </GlassButton>
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget;
            setStuck(el.scrollHeight - el.scrollTop - el.clientHeight < 80);
          }}
          className="k1-scroll h-full overflow-y-auto overscroll-contain"
        >
          <div className="mx-auto flex min-h-full max-w-[720px] flex-col justify-end gap-4 px-4 pt-6 pb-4">
            <p className="text-center text-11 text-ink-3">Krasis One asks before it spends money or messages customers.</p>
            {list.map((m, i) => (
              <Message key={m.id} m={m} last={i === list.length - 1} />
            ))}
          </div>
        </div>
        <AnimatePresence>
          {!stuck && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }} className="absolute bottom-3 left-1/2 -translate-x-1/2">
              <GlassButton variant="icon" label="Scroll to latest" onClick={() => scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" })}>
                <ArrowDown />
              </GlassButton>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="shrink-0 px-4 pt-1 pb-4 max-lg:pb-[max(12px,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-[720px]">
          <Glass variant="panel" radius={14} className="p-3">
            <AskMenu busy={busy} />
          </Glass>
        </div>
      </div>
    </div>
  );
}

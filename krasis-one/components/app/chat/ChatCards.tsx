"use client";

import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Check, CheckCircle2, Clock3, Star, Users, X } from "lucide-react";
import { GlassButton } from "@/components/glass/GlassButton";
import { ApproveButton } from "@/components/glass/MorphButton";
import { Avatar } from "@/components/glass/Avatar";
import { time12 } from "@/components/app/ui";
import type { Card } from "@/lib/agent-sim/types";
import { approveCard, cancelCard, postReply, send } from "@/lib/agent-sim/runner";
import { inr, num } from "@/lib/format/money";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { pick } from "@/lib/tenant";

function Shell({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={spring.soft} className={cn("k1-surface-2 overflow-hidden", className)}>
      {children}
    </motion.div>
  );
}

function ApprovalCard({ card, msgId, idx }: { card: Extract<Card, { type: "approval" }>; msgId: string; idx: number }) {
  return (
    <Shell>
      {card.photo && (
        <div className="relative aspect-[16/6] max-h-36">
          <Image src={card.photo} alt="" fill sizes="560px" className="object-cover" />
        </div>
      )}
      <div className="p-4">
        <p className="text-12 font-medium text-accent-text">Needs your OK</p>
        <p className="k1-title mt-0.5 text-14 text-ink">{card.title}</p>
        <p className="text-13 text-ink-2">{card.detail}</p>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-12 text-ink-2">
          {card.audience !== undefined && (
            <span className="flex items-center gap-1.5">
              <Users className="size-4" /> <b className="k1-num font-medium text-ink">{num(card.audience)}</b> people
            </span>
          )}
          {card.cost !== undefined && (
            <span>
              Costs <b className="k1-num font-medium text-ink">{inr(card.cost)}</b>
            </span>
          )}
        </div>
        {card.preview && (
          <div className="mt-3 rounded-[16px] rounded-tl-[6px] bg-white/[0.05] p-3 text-13 leading-relaxed text-ink">
            <p className="mb-1 text-12 text-ink-3">{pick("What customers will see", "What clients will see")}</p>
            {card.preview.replace("{name}", "Priya")}
          </div>
        )}
        <div className="mt-4 flex items-center justify-end gap-2">
          {card.state === "pending" && (
            <>
              <GlassButton variant="ghost" size="sm" onClick={() => cancelCard(msgId, idx)}>
                Cancel
              </GlassButton>
              <ApproveButton className="!h-10" onApprove={() => void setTimeout(() => void approveCard(msgId, idx), 750)} />
            </>
          )}
          {card.state === "approved" && (
            <span className="flex items-center gap-1.5 text-12 font-medium text-success">
              <CheckCircle2 className="size-4" /> Approved
            </span>
          )}
          {card.state === "cancelled" && (
            <span className="flex items-center gap-1.5 text-12 text-ink-3">
              <X className="size-4" /> Cancelled — nothing was sent
            </span>
          )}
        </div>
      </div>
    </Shell>
  );
}

function ProgressCard({ card }: { card: Extract<Card, { type: "progress" }> }) {
  return (
    <Shell className="p-4">
      <div className="flex items-center justify-between text-13">
        <span className={cn("flex items-center gap-2", card.done ? "text-success" : "text-ink")}>
          {card.done ? <CheckCircle2 className="size-4" /> : <span className="k1-live-dot" />}
          {card.label}
        </span>
        <span className="k1-num text-12 text-ink-2">{Math.round(card.value * 100)}%</span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
        <motion.div className={cn("h-full rounded-full", card.done ? "bg-success" : "bg-accent")} animate={{ width: `${card.value * 100}%` }} transition={spring.soft} />
      </div>
      <AnimatePresence>
        {card.result && (
          <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="pt-3 text-13 text-ink">
            {card.result}
          </motion.p>
        )}
      </AnimatePresence>
    </Shell>
  );
}

function ChartCard({ card }: { card: Extract<Card, { type: "chart" }> }) {
  const max = Math.max(...card.bars.map((b) => b.value));
  return (
    <Shell className="p-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-13 text-ink-2">{card.title}</p>
        <p className="k1-num text-17 font-semibold text-ink">{inr(card.total)}</p>
      </div>
      <div className="mt-4 flex h-[120px] items-end gap-2" role="img" aria-label={card.title}>
        {card.bars.map((b, i) => (
          <div key={b.label} className="flex flex-1 flex-col items-center gap-1.5">
            <motion.div
              className={cn("w-full rounded-[6px]", i === card.bars.length - 1 ? "bg-accent" : "bg-white/[0.16]")}
              initial={{ height: 0 }}
              animate={{ height: `${(b.value / max) * 96}px` }}
              transition={{ ...spring.soft, delay: i * 0.04 }}
              title={`${b.label} · ${inr(b.value)}`}
            />
            <span className="text-12 text-ink-3">{b.label}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-12 text-ink-2">{card.note}</p>
    </Shell>
  );
}

function PeopleCard({ card }: { card: Extract<Card, { type: "people" }> }) {
  return (
    <Shell className="p-2">
      <p className="px-2 pt-2 pb-1 text-12 text-ink-2">{card.title}</p>
      {card.rows.map((r) => (
        <div key={r.name} className="flex items-center gap-3 rounded-[12px] p-2">
          <Avatar name={r.name} size="sm" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-13 text-ink">{r.name}</span>
            <span className="block text-12 text-ink-2">{r.meta}</span>
          </span>
          <span className="k1-num text-13 text-ink">{r.value}</span>
        </div>
      ))}
    </Shell>
  );
}

function BookingsCard({ card }: { card: Extract<Card, { type: "bookings" }> }) {
  return (
    <Shell className="p-2">
      <p className="px-2 pt-2 pb-1 text-12 text-ink-2">{card.title}</p>
      {card.rows.map((r) => (
        <div key={r.name + r.time} className="flex items-center gap-3 rounded-[12px] p-2 text-13">
          <span className="k1-num w-[70px] shrink-0 text-ink-2">{time12(r.time)}</span>
          <span className="min-w-0 flex-1 truncate text-ink">{r.name}</span>
          <span className="text-12 text-ink-2">
            {r.party} · {r.table}
          </span>
        </div>
      ))}
    </Shell>
  );
}

function CreativesCard({ card }: { card: Extract<Card, { type: "creatives" }> }) {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <Shell className="p-3">
      <p className="px-1 pb-2 text-12 text-ink-2">{card.title}</p>
      <div className="-mx-3 flex snap-x gap-2.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none]">
        {card.variants.map((v, i) => (
          <button
            key={i}
            type="button"
            onClick={() => {
              setPicked(i);
              void send(`Use version ${i + 1}`);
            }}
            disabled={picked !== null}
            className={cn(
              "relative aspect-[4/5] w-[190px] shrink-0 snap-start overflow-hidden rounded-[16px] text-left outline-none transition-[box-shadow,opacity] focus-visible:ring-2 focus-visible:ring-accent",
              picked === i && "ring-2 ring-accent",
              picked !== null && picked !== i && "opacity-45",
            )}
          >
            <Image src={v.photo} alt="" fill sizes="190px" className="object-cover" />
            <div
              className={cn(
                "absolute inset-0 flex flex-col p-3",
                v.style === "editorial" && "justify-end bg-[linear-gradient(180deg,transparent_40%,rgb(10_8_6/0.85))]",
                v.style === "bold" && "justify-start bg-[linear-gradient(180deg,rgb(28_18_6/0.7),transparent_60%)]",
                v.style === "minimal" && "items-center justify-center bg-black/35 text-center",
              )}
            >
              <span className={cn("font-semibold text-[#f7f3ec]", v.style === "bold" ? "text-20 leading-tight uppercase" : "k1-title text-17 leading-tight", v.style === "editorial" && "font-serif italic")}>
                {v.headline}
              </span>
              <span className="mt-1 text-12 text-[#f7f3ec]/80">{v.sub}</span>
            </div>
            <span className="absolute top-2 right-2 rounded-full bg-black/55 px-2 py-0.5 text-12 text-ink">V{i + 1}</span>
          </button>
        ))}
      </div>
    </Shell>
  );
}

function ReviewsCard({ card, msgId, idx }: { card: Extract<Card, { type: "reviews" }>; msgId: string; idx: number }) {
  return (
    <Shell className="divide-y divide-white/[0.06]">
      {card.rows.map((r, i) => (
        <div key={r.author} className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-13 font-medium text-ink">{r.author}</span>
            <span className="flex gap-0.5" aria-label={`${r.stars} stars`}>
              {Array.from({ length: 5 }, (_, s) => (
                <Star key={s} className={cn("size-3.5", s < r.stars ? "fill-warning text-warning" : "text-ink-3")} />
              ))}
            </span>
          </div>
          <p className="mt-1 text-13 text-ink-2">“{r.text}”</p>
          <div className="mt-2.5 rounded-[14px] bg-white/[0.05] p-3 text-13 text-ink">
            <p className="mb-1 text-12 text-ink-3">Your reply</p>
            {r.reply}
          </div>
          <div className="mt-2.5 flex justify-end">
            {r.posted ? (
              <span className="flex items-center gap-1.5 text-12 font-medium text-success">
                <Check className="size-4" /> Posted
              </span>
            ) : (
              <GlassButton size="sm" variant={r.stars <= 3 ? "primary" : "secondary"} onClick={() => postReply(msgId, idx, i)}>
                Post reply
              </GlassButton>
            )}
          </div>
        </div>
      ))}
    </Shell>
  );
}

function ConfirmCard({ card }: { card: Extract<Card, { type: "confirm" }> }) {
  return (
    <Shell className="p-4">
      <p className="flex items-center gap-2 text-13 font-semibold text-success">
        <CheckCircle2 className="size-[18px]" /> {card.title}
      </p>
      <ul className="mt-2 space-y-1 text-13 text-ink-2">
        {card.lines.map((l) => (
          <li key={l} className="flex items-center gap-2">
            <Clock3 className="size-3.5 text-ink-3" /> {l}
          </li>
        ))}
      </ul>
    </Shell>
  );
}

export function ChatCard({ card, msgId, idx }: { card: Card; msgId: string; idx: number }) {
  switch (card.type) {
    case "approval":
      return <ApprovalCard card={card} msgId={msgId} idx={idx} />;
    case "progress":
      return <ProgressCard card={card} />;
    case "chart":
      return <ChartCard card={card} />;
    case "people":
      return <PeopleCard card={card} />;
    case "bookings":
      return <BookingsCard card={card} />;
    case "creatives":
      return <CreativesCard card={card} />;
    case "reviews":
      return <ReviewsCard card={card} msgId={msgId} idx={idx} />;
    case "confirm":
      return <ConfirmCard card={card} />;
  }
}

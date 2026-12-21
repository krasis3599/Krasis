"use client";

import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import {
  Check,
  Clock3,
  Megaphone,
  MessageSquareText,
  PackagePlus,
  Pencil,
  Star,
  Target,
  Undo2,
  Users,
  X,
} from "lucide-react";
import { GlassButton } from "@/components/glass/GlassButton";
import { ApproveButton } from "@/components/glass/MorphButton";
import { SwipeRow } from "@/components/glass/SwipeRow";
import { Switch } from "@/components/glass/Switch";
import { EmptyState } from "@/components/glass/States";
import { useToast } from "@/components/glass/Toast";
import {
  Card,
  CardHead,
  Page,
  Reveal,
  ScreenHeader,
} from "@/components/app/ui";
import { useDemo } from "@/lib/store/demo";
import { useUI } from "@/lib/store/ui";
import { send } from "@/lib/agent-sim/runner";
import {
  business,
  type Approval,
  type ApprovalKind,
} from "@/lib/mock/emberOak";
import { inr, num } from "@/lib/format/money";
import { useMounted } from "@/lib/hooks/useMounted";
import { useMediaQuery } from "@/lib/hooks/useMediaQuery";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/cn";
import { pick } from "@/lib/tenant";

const kindMeta: Record<
  ApprovalKind,
  { label: string; icon: typeof Megaphone; revenue: number }
> = {
  campaign: { label: "Campaign", icon: Megaphone, revenue: pick(6400, 50000) },
  ad: { label: "Ad", icon: Target, revenue: 4800 },
  review: { label: "Review reply", icon: Star, revenue: 0 },
  winback: { label: pick("Win-back", "Follow-up"), icon: Users, revenue: pick(3200, 25000) },
  purchase: { label: "Purchase", icon: PackagePlus, revenue: 0 },
};

/** Minutes left, ticking every 30 s from first render. */
function useMinutesLeft(start: number) {
  const mounted = useMounted();
  const [t0] = useState(() => Date.now());
  const [now, setNow] = useState(t0);
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(i);
  }, []);
  return mounted ? Math.max(0, start - Math.floor((now - t0) / 60_000)) : start;
}

function Expiry({ minutes }: { minutes: number }) {
  const left = useMinutesLeft(minutes);
  const h = Math.floor(left / 60);
  const m = left % 60;
  const urgent = left < 8 * 60;
  return (
    <span
      className={cn(
        "k1-num inline-flex items-center gap-1 text-12",
        urgent ? "text-warning" : "text-ink-3",
      )}
      suppressHydrationWarning
    >
      <Clock3 className="size-3.5" />
      {h >= 24
        ? `${Math.floor(h / 24)}d ${h % 24}h left`
        : `${h}h ${String(m).padStart(2, "0")}m left`}
    </span>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="k1-label">{label}</p>
      <p className="k1-num mt-0.5 truncate text-13 text-ink">{value}</p>
    </div>
  );
}

function ApprovalCard({
  a,
  onApprove,
  onDecline,
}: {
  a: Approval;
  onApprove: () => void;
  onDecline: () => void;
}) {
  const meta = kindMeta[a.kind];
  const Icon = meta.icon;
  const setTalk = useUI((s) => s.setTalk);
  const preview = a.preview?.replace("{name}", "Priya");
  return (
    <article className="k1-surface overflow-hidden !bg-[rgb(24_24_27)] p-0">
      <div className="grid gap-0 md:grid-cols-[200px_minmax(0,1fr)]">
        {a.photo ? (
          <div className="relative aspect-[16/7] md:aspect-auto">
            <Image
              src={a.photo}
              alt=""
              fill
              sizes="(min-width: 768px) 200px, 100vw"
              className="object-cover"
            />
          </div>
        ) : (
          <div className="grid aspect-[16/5] place-items-center bg-white/[0.025] md:aspect-auto">
            <span
              className="flex items-center gap-1 text-warning"
              aria-label="3 out of 5 stars"
            >
              {[0, 1, 2, 3, 4].map((i) => (
                <Star
                  key={i}
                  className={cn(
                    "size-4",
                    i < 3 ? "fill-current" : "opacity-30",
                  )}
                />
              ))}
            </span>
          </div>
        )}
        <div className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="k1-label flex items-center gap-1.5">
                <Icon className="size-3.5" /> {meta.label}
              </p>
              <h3 className="mt-1 text-14 font-semibold text-ink">{a.title}</h3>
              <p className="mt-0.5 text-12 text-ink-2">{a.detail}</p>
            </div>
            <Expiry minutes={a.expiresInMin} />
          </div>

          <div className="mt-3 grid grid-cols-3 gap-3 border-y border-hairline py-2.5">
            <Fact label="Cost" value={a.cost ? inr(a.cost) : "Free"} />
            <Fact
              label="Reaches"
              value={
                a.audience
                  ? `${num(a.audience)} people`
                  : a.kind === "ad"
                    ? "≈ 18,000 nearby"
                    : a.kind === "purchase"
                      ? "Supplier order"
                      : "1 reviewer"
              }
            />
            <Fact
              label="Expected"
              value={meta.revenue ? `≈ ${inr(meta.revenue)}` : a.kind === "purchase" ? "No stock-out" : "Trust"}
            />
          </div>

          <p className="mt-3 text-12 text-ink-2">
            <span className="text-ink-3">Why: </span>
            {a.why}
          </p>

          {preview && (
            <div className="mt-3 rounded-[10px] bg-white/[0.04] p-3 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">
              <p className="k1-label mb-1 flex items-center gap-1.5">
                <MessageSquareText className="size-3.5" />{" "}
                {a.kind === "review"
                  ? "Reply on Google"
                  : "Message on WhatsApp"}
              </p>
              <p className="text-13 leading-relaxed text-ink">{preview}</p>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-end gap-1.5">
            <GlassButton
              variant="ghost"
              size="sm"
              leading={<Pencil />}
              onClick={() => {
                setTalk(true);
                void send(`Change the ${a.title.toLowerCase()}`);
              }}
            >
              Change it
            </GlassButton>
            <GlassButton variant="secondary" size="sm" onClick={onDecline}>
              Not now
            </GlassButton>
            <ApproveButton
              className="!h-7 !min-w-[92px] !px-3 text-12"
              label={a.cost ? `Approve ${inr(a.cost)}` : "Approve"}
              onApprove={() => void setTimeout(onApprove, 900)}
            />
          </div>
        </div>
      </div>
    </article>
  );
}

function Rules() {
  const [reviews, setReviews] = useState(true);
  const [small, setSmall] = useState(false);
  const [quiet, setQuiet] = useState(true);
  return (
    <Card>
      <CardHead
        title="What can skip you"
        meta="Rules your team follows without asking."
      />
      <div className="space-y-3.5">
        <Switch
          checked={reviews}
          onCheckedChange={setReviews}
          label="Reply to 4★ and 5★ reviews"
          description="Lower ratings always wait for you"
        />
        <Switch
          checked={small}
          onCheckedChange={setSmall}
          label={pick("Reorder stock up to ₹2,000 on its own", "Renew client domains up to ₹2,000 on its own")}
          description="Anything above waits for you"
        />
        <Switch
          checked={quiet}
          onCheckedChange={setQuiet}
          label="No messages after 9 pm"
          description="Campaigns queue until 10 am"
        />
      </div>
    </Card>
  );
}

function History() {
  const history = useDemo((s) => s.history);
  const mounted = useMounted();
  const list = mounted ? history : [];
  return (
    <Card>
      <CardHead
        title="Decided"
        meta={
          list.length
            ? `${list.length} this session`
            : "Your decisions show up here."
        }
      />
      {list.length === 0 ? (
        <p className="py-4 text-12 text-ink-3">Nothing yet.</p>
      ) : (
        <ul className="-mx-1 space-y-0.5">
          <AnimatePresence initial={false}>
            {list.map((d) => (
              <motion.li
                key={`${d.id}-${d.at}`}
                layout
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={spring.soft}
                className="k1-row flex items-center gap-2.5 rounded-[8px] px-1 py-1.5"
              >
                <span
                  className={cn(
                    "grid size-5 place-items-center rounded-full",
                    d.decision === "approved"
                      ? "bg-success-tint text-success"
                      : "bg-white/[0.06] text-ink-3",
                  )}
                >
                  {d.decision === "approved" ? (
                    <Check className="size-3" />
                  ) : (
                    <X className="size-3" />
                  )}
                </span>
                <span className="min-w-0 flex-1 truncate text-13 text-ink">
                  {d.title}
                </span>
                <span className="k1-num text-12 text-ink-3">
                  {d.decision === "approved"
                    ? d.cost
                      ? inr(d.cost)
                      : "Free"
                    : "Skipped"}
                </span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </Card>
  );
}

export function ApprovalsScreen() {
  const approvals = useDemo((s) => s.approvals);
  const approve = useDemo((s) => s.approve);
  const decline = useDemo((s) => s.decline);
  const addRevenue = useDemo((s) => s.addRevenue);
  const toast = useToast();
  const mounted = useMounted();
  const touch = useMediaQuery("(pointer: coarse)", false);
  const list = mounted ? approvals : [];
  const spend = list.reduce((t, a) => t + (a.cost ?? 0), 0);

  function doApprove(a: Approval) {
    approve(a.id);
    const r = kindMeta[a.kind].revenue;
    if (r) addRevenue(r);
    toast.show({
      title: "Approved",
      detail:
        a.kind === "review"
          ? "Reply posted on Google"
          : a.kind === "ad"
            ? "Ad goes live in a few minutes"
            : a.kind === "purchase"
              ? "Order sent to the supplier"
              : `Sending to ${num(a.audience ?? 0)} people`,
      tone: "success",
    });
  }
  function doDecline(a: Approval) {
    decline(a.id);
    toast.show({
      title: "Skipped",
      detail: a.title,
      icon: <Undo2 className="size-4" />,
    });
  }

  return (
    <Page>
      <ScreenHeader
        label={`${business.name} · approvals`}
        title={
          list.length
            ? `${list.length} ${list.length === 1 ? "thing needs" : "things need"} your OK`
            : "All clear."
        }
        sub={
          list.length
            ? `Nothing is sent or spent until you say so. ${spend ? `${inr(spend)} waiting in total.` : ""}`
            : "Your team will ask here before it spends money or messages customers."
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="space-y-3">
          {mounted && list.length === 0 && (
            <Card>
              <EmptyState
                title="Nothing waiting."
                body={pick("When your team wants to run an offer, reorder stock or answer a tricky review, it lands here first.", "When your team wants to run an offer, message past leads or answer a tricky review, it lands here first.")}
              />
            </Card>
          )}
          {touch && list.length > 0 && (
            <p className="text-12 text-ink-3">
              Swipe right to approve, left to skip.
            </p>
          )}
          <AnimatePresence initial={false}>
            {list.map((a, i) => (
              <motion.div
                key={a.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 40, height: 0, marginTop: 0 }}
                transition={{ ...spring.soft, delay: 0.04 * i }}
              >
                {touch ? (
                  <SwipeRow
                    className="!rounded-[12px]"
                    leading={{
                      label: "Approve",
                      icon: <Check />,
                      tone: "success",
                      onTrigger: () => doApprove(a),
                    }}
                    trailing={{
                      label: "Not now",
                      icon: <X />,
                      tone: "neutral",
                      onTrigger: () => doDecline(a),
                    }}
                  >
                    <ApprovalCard
                      a={a}
                      onApprove={() => doApprove(a)}
                      onDecline={() => doDecline(a)}
                    />
                  </SwipeRow>
                ) : (
                  <ApprovalCard
                    a={a}
                    onApprove={() => doApprove(a)}
                    onDecline={() => doDecline(a)}
                  />
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        <div className="space-y-3">
          <Reveal i={1}>
            <History />
          </Reveal>
          <Reveal i={2}>
            <Rules />
          </Reveal>
        </div>
      </div>
    </Page>
  );
}

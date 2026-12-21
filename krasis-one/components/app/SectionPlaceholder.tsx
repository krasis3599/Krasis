"use client";

import { Sparkles } from "lucide-react";
import { GlassButton } from "@/components/glass/GlassButton";
import { Card, Page, ScreenHeader } from "@/components/app/ui";
import { WallpaperPicker } from "@/components/os/MenuBar";
import { useUI } from "@/lib/store/ui";
import { send } from "@/lib/agent-sim/runner";
import { sectionById } from "@/lib/nav";

const phase: Record<string, number> = { approvals: 3, inbox: 4, bookings: 4, orders: 4, customers: 4, campaigns: 5, creatives: 5, ads: 5, reviews: 5, reports: 5, automations: 5, website: 6, settings: 2 };
const prompt: Record<string, string> = {
  approvals: "What needs my OK?",
  inbox: "Show me tonight's bookings",
  bookings: "Show me tonight's bookings",
  orders: "How did last week go?",
  customers: "Who are my best customers?",
  campaigns: "Run a weekend offer",
  creatives: "Make a Christmas post",
  ads: "Spend ₹2,000 on Instagram this weekend",
  reviews: "Reply to my reviews",
  website: "Change my hours to 11 pm",
  reports: "How did last week go?",
  automations: "Bring back old customers",
  settings: "Change my hours to 11 pm",
};

export function SectionPlaceholder({ id }: { id: string }) {
  const s = sectionById(id)!;
  const Icon = s.icon;
  const setTalk = useUI((x) => x.setTalk);
  const ask = prompt[id] ?? "What can you do?";
  return (
    <Page>
      <ScreenHeader label={`Phase ${phase[id] ?? 2} · in progress`} title={s.label} sub={s.blurb} />
      <Card className="grid place-items-center px-6 py-14 text-center">
        <span className="grid size-11 place-items-center rounded-[12px] bg-white/[0.05] text-ink-2 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)]">
          <Icon className="size-5" strokeWidth={1.5} />
        </span>
        <p className="k1-serif mt-4 text-32 text-ink">This room is still being set up.</p>
        <p className="mt-2 max-w-md text-13 text-ink-2">
          The full {s.label} screen arrives in phase {phase[id] ?? 2}. Your team can already handle it from a message — try it:
        </p>
        <GlassButton
          variant="primary"
          size="lg"
          className="mt-5"
          leading={<Sparkles />}
          onClick={() => {
            setTalk(true);
            void send(ask);
          }}
        >
          “{ask}”
        </GlassButton>
      </Card>
      {id === "settings" && (
        <Card className="mt-3">
          <p className="k1-label mb-3">Wallpaper</p>
          <WallpaperPicker grid={4} />
        </Card>
      )}
    </Page>
  );
}

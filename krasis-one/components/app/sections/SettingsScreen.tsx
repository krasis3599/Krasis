"use client";

import { useState } from "react";
import { Clock, RotateCcw } from "lucide-react";
import { GlassButton } from "@/components/glass/GlassButton";
import { TextField } from "@/components/glass/Field";
import { Switch } from "@/components/glass/Switch";
import { useToast } from "@/components/glass/Toast";
import { Card, CardHead, Page, ScreenHeader } from "@/components/app/ui";
import { Segmented } from "@/components/glass/Segmented";
import { usePrefs } from "@/lib/store/prefs";
import { Moon, Sun } from "lucide-react";
import { useDemo } from "@/lib/store/demo";
import { resetBrain } from "@/lib/ai/brain";
import { business } from "@/lib/mock/emberOak";
import { useMounted } from "@/lib/hooks/useMounted";
import { pick } from "@/lib/tenant";

function Hours() {
  const mounted = useMounted();
  const hours = useDemo((s) => s.hours);
  const setHours = useDemo((s) => s.setHours);
  const toast = useToast();
  const [open, setOpen] = useState<string | null>(null);
  const [close, setClose] = useState<string | null>(null);
  const o = open ?? (mounted ? hours.open : business.hours.open);
  const c = close ?? (mounted ? hours.close : business.hours.close);
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        setHours({ open: o, close: c });
        useDemo.getState().log(`Hours updated to ${o} – ${c}`, "site");
        toast.show({ title: "Hours updated", detail: "Website, Google and chat replies", tone: "success" });
      }}
    >
      <TextField className="min-w-[140px] flex-1" label="Opens" value={o} onChange={(e) => setOpen(e.target.value)} leading={<Clock className="size-3.5 text-ink-3" />} />
      <TextField className="min-w-[140px] flex-1" label="Closes" value={c} onChange={(e) => setClose(e.target.value)} leading={<Clock className="size-3.5 text-ink-3" />} />
      <GlassButton type="submit" size="md" shape="rounded" className="h-9 px-4">
        Save
      </GlassButton>
    </form>
  );
}

/** Dark (default) or light glass. Light starts on the White background unless one was picked. */
export function Appearance() {
  const mounted = useMounted();
  const theme = usePrefs((s) => s.theme);
  const set = usePrefs((s) => s.set);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-13 font-medium text-ink">Appearance</p>
        <p className="text-12 text-ink-2">{(mounted ? theme : "dark") === "light" ? "Light glass on white" : "Dark glass on black"}</p>
      </div>
      <Segmented
        size="sm"
        ariaLabel="Appearance"
        value={mounted ? theme : "dark"}
        onChange={(v) => set({ theme: v })}
        options={[
          { value: "dark", label: <span className="flex items-center gap-1.5"><Moon className="size-3.5" /> Dark</span> },
          { value: "light", label: <span className="flex items-center gap-1.5"><Sun className="size-3.5" /> Light</span> },
        ]}
      />
    </div>
  );
}

export function SettingsScreen() {
  const toast = useToast();
  const [rules, setRules] = useState({ reviews: true, chats: true, spend: true, quiet: true });
  return (
    <Page>
      <ScreenHeader label="Workspace" title="Settings" sub="Your business, how Krasis One thinks, and what it may do without asking." />
      <div className="grid gap-3 lg:grid-cols-2">
        <Card>
          <CardHead title="Business" meta={`${business.name} · ${business.area}`} />
          <div className="mb-3 grid gap-2 sm:grid-cols-2">
            <TextField label="Name" defaultValue={business.name} />
            <TextField label="Area" defaultValue={business.area} />
          </div>
          <Hours />
        </Card>

        <Card>
          <CardHead title="Ask me first" meta="What Krasis One may do on its own" />
          <div className="space-y-3">
            <Switch checked={rules.spend} onCheckedChange={(v) => setRules((r) => ({ ...r, spend: v }))} label={pick("Any spend or message to many customers", "Any spend or message to many clients")} description={pick("Offers and supplier orders wait for your OK", "Offers and freelancer payments wait for your OK")} />
            <Switch checked={rules.reviews} onCheckedChange={(v) => setRules((r) => ({ ...r, reviews: v }))} label="Replies to 3★ reviews and below" description="4–5★ replies go out on their own" />
            <Switch checked={rules.chats} onCheckedChange={(v) => setRules((r) => ({ ...r, chats: v }))} label="Refunds and complaints in chat" description="Krasis One hands the chat to you" />
            <Switch checked={rules.quiet} onCheckedChange={(v) => setRules((r) => ({ ...r, quiet: v }))} label="Quiet hours, 10 pm – 8 am" description={pick("No customer messages overnight", "No client messages overnight")} />
          </div>
        </Card>

        <Card>
          <CardHead title="Live messaging" meta="In the real app" />
          <p className="text-13 text-ink-2">This is a demo with sample data. In the real Krasis One app, each brand signs in with the account Krasis sets up for them, and real email and WhatsApp messages land in the inbox.</p>
        </Card>

        <Card>
          <Appearance />
        </Card>

        <Card>
          <CardHead title="Demo data" meta="Bookings, approvals, chats and chat history" />
          <GlassButton
            variant="ghost"
            size="sm"
            leading={<RotateCcw />}
            onClick={() => {
              useDemo.getState().reset();
              resetBrain();
              toast.show({ title: "Demo reset", detail: "Everything is back to this morning" });
            }}
          >
            Reset the demo
          </GlassButton>
        </Card>
      </div>
    </Page>
  );
}

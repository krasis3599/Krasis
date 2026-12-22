"use client";

import { CheckCircle2, Inbox, Lock, Repeat, Users } from "lucide-react";
import { Card, Page, Reveal, ScreenHeader } from "@/components/app/ui";
import { LiveSupport } from "@/components/account/LiveSupport";

const topics = [
  { icon: Inbox, title: "Inbox", text: "Emails and WhatsApp messages from your customers land here. Reply from the same screen. On WhatsApp you can reply freely for 24 hours after a customer writes; after that, WhatsApp only allows approved templates." },
  { icon: Repeat, title: "Automations", text: "Pick when (a new customer, any message, or someone gone quiet) and what to send. Every send checks the rules first: permission for WhatsApp, the 24-hour window, and anyone who said stop." },
  { icon: CheckCircle2, title: "Approvals", text: "Automations set to “ask me first” wait here. Tap Send or Don’t send. If the rules changed since (for example the 24-hour window closed), it won’t send and tells you why." },
  { icon: Users, title: "Customers", text: "Everyone who has written to you, plus anyone you add. Only switch on “WhatsApp OK” for people who agreed to hear from you on WhatsApp." },
  { icon: Lock, title: "Your account", text: "Krasis created your account; only you know your password. Turn on two-step sign-in in Settings for extra safety. Forgot your password or lost your phone? Ask Krasis to reset it." },
];

export function AccountHelp({ businessId }: { businessId: string | null }) {
  return (
    <Page>
      <ScreenHeader label="Support" title="We’re here to help" sub="Raise a ticket and talk to the Krasis team right here, or email us." />
      <LiveSupport businessId={businessId} />
      <h2 className="k1-label mt-6 mb-2">How Krasis One works</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {topics.map((t, i) => (
          <Reveal key={t.title} i={i}>
            <Card className="h-full">
              <t.icon className="size-5 text-accent-text" strokeWidth={1.7} />
              <p className="mt-2 text-14 font-medium text-ink">{t.title}</p>
              <p className="mt-1 text-13 text-ink-2">{t.text}</p>
            </Card>
          </Reveal>
        ))}
      </div>
    </Page>
  );
}

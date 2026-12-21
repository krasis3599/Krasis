"use client";

import Link from "next/link";
import { useState } from "react";
import { AtSign, Check, Copy, LogOut, Mail, MessageCircle, ShieldCheck } from "lucide-react";
import { GlassButton } from "@/components/glass/GlassButton";
import { TextField } from "@/components/glass/Field";
import { useToast } from "@/components/glass/Toast";
import { Card, CardHead } from "@/components/app/ui";
import { api, supabase, useLiveConfig, useSession } from "@/lib/live/client";
import { useMe, type LiveBusiness, type Me } from "@/lib/live/data";
import { BASE } from "@/lib/base";
import { cn } from "@/lib/cn";

function Dot({ on, label }: { on: boolean; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-12 text-ink-2">
      <span className={cn("size-1.5 rounded-full", on ? "bg-success" : "bg-white/25")} aria-hidden />
      {label}
      <span className="sr-only">{on ? "ready" : "not set up"}</span>
    </span>
  );
}

function SignIn() {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  if (sent)
    return (
      <p className="text-13 text-ink-2">
        Check <span className="text-ink">{email}</span> for a sign-in link. Open it on this device, in this browser.
      </p>
    );
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const sb = await supabase();
        if (!sb || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return;
        setBusy(true);
        const { error } = await sb.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: `${location.origin}${BASE}/app/settings` } });
        setBusy(false);
        if (error) toast.show({ title: "Couldn't send the link", detail: error.status === 429 ? "Too many tries. Wait a minute." : "Check the address and try again.", tone: "warning" });
        else setSent(true);
      }}
    >
      <TextField className="min-w-[220px] flex-1" label="Your email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} leading={<AtSign className="size-3.5 text-ink-3" />} />
      <GlassButton type="submit" variant="primary" size="md" shape="rounded" className="h-9 px-4" disabled={busy}>
        {busy ? "Sending…" : "Email me a sign-in link"}
      </GlassButton>
    </form>
  );
}

function CreateBusiness({ onDone }: { onDone: () => void }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim()) return;
        setBusy(true);
        try {
          await api("/api/me", { name: name.trim() });
          onDone();
        } catch (err) {
          toast.show({ title: "Couldn't create it", detail: err instanceof Error ? err.message : undefined, tone: "warning" });
        }
        setBusy(false);
      }}
    >
      <TextField className="min-w-[220px] flex-1" label="Business name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
      <GlassButton type="submit" variant="primary" size="md" shape="rounded" className="h-9 px-4" disabled={busy || !name.trim()}>
        Create
      </GlassButton>
    </form>
  );
}

function Copyable({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard?.writeText(text).then(() => (setDone(true), setTimeout(() => setDone(false), 1500)))}
      className="inline-flex max-w-full items-center gap-1.5 rounded-[8px] bg-white/[0.06] px-2 py-1 font-mono text-12 text-ink hover:bg-white/[0.1]"
      aria-label={`Copy ${text}`}
    >
      <span className="truncate">{text}</span>
      {done ? <Check className="size-3.5 shrink-0 text-success" /> : <Copy className="size-3.5 shrink-0 text-ink-3" />}
    </button>
  );
}

function Channels({ biz, server, onChange }: { biz: LiveBusiness; server: Me["server"]; onChange: () => void }) {
  const toast = useToast();
  const owner = biz.role === "owner";
  const email = biz.channels.find((c) => c.kind === "email");
  const wa = biz.channels.find((c) => c.kind === "whatsapp");
  const [replyTo, setReplyTo] = useState(email?.email_reply_to ?? "");
  const [phoneId, setPhoneId] = useState("");
  const [busy, setBusy] = useState<"email" | "whatsapp" | null>(null);

  const save = async (kind: "email" | "whatsapp") => {
    setBusy(kind);
    try {
      const r = await api<{ display?: string; inbound?: string | null }>("/api/channels", kind === "email" ? { businessId: biz.id, kind, replyTo: replyTo.trim() || undefined } : { businessId: biz.id, kind, phoneNumberId: phoneId.trim() });
      toast.show({ title: kind === "email" ? "Email is on" : `WhatsApp connected${r.display ? ` · ${r.display}` : ""}`, tone: "success" });
      setPhoneId("");
      onChange();
    } catch (err) {
      toast.show({ title: kind === "email" ? "Couldn't switch on email" : "Couldn't connect WhatsApp", detail: err instanceof Error ? err.message : undefined, tone: "warning" });
    }
    setBusy(null);
  };

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="rounded-[12px] bg-white/[0.03] p-3 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">
        <div className="mb-2 flex items-center justify-between">
          <p className="flex items-center gap-2 text-13 font-medium text-ink">
            <Mail className="size-4 text-ink-2" /> Email
          </p>
          <Dot on={Boolean(email?.active && server.email)} label={email?.active ? "On" : "Off"} />
        </div>
        {!server.email ? (
          <p className="text-12 text-ink-3">Waiting on the server: email sending isn’t set up yet.</p>
        ) : (
          <>
            {server.emailTestMode && (
              <p className="mb-2 text-12 text-ink-3">
                Test mode: mail goes out from Resend’s test address and only reaches the email you signed up to Resend with. Verify your domain in Resend to send to customers.
              </p>
            )}
            {email?.email_inbound && (
              <div className="mb-2 space-y-1">
                <p className="text-12 text-ink-2">Customer replies come back to:</p>
                <Copyable text={email.email_inbound} />
              </div>
            )}
            {owner && (
              <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => (e.preventDefault(), save("email"))}>
                <TextField className="min-w-[180px] flex-1" label="Reply-to (optional)" type="email" value={replyTo} onChange={(e) => setReplyTo(e.target.value)} placeholder="you@yourbusiness.in" />
                <GlassButton type="submit" size="md" shape="rounded" className="h-9 px-3" disabled={busy !== null}>
                  {email ? "Save" : "Switch on"}
                </GlassButton>
              </form>
            )}
          </>
        )}
      </div>
      <div className="rounded-[12px] bg-white/[0.03] p-3 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">
        <div className="mb-2 flex items-center justify-between">
          <p className="flex items-center gap-2 text-13 font-medium text-ink">
            <MessageCircle className="size-4 text-ink-2" /> WhatsApp
          </p>
          <Dot on={Boolean(wa?.active && server.whatsapp)} label={wa?.active ? (wa.display_phone ?? "On") : "Off"} />
        </div>
        {!server.whatsapp ? (
          <p className="text-12 text-ink-3">Waiting on the server: the WhatsApp Business account isn’t linked yet.</p>
        ) : owner ? (
          <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => (e.preventDefault(), save("whatsapp"))}>
            <TextField className="min-w-[180px] flex-1" label="Phone number ID" inputMode="numeric" value={phoneId} onChange={(e) => setPhoneId(e.target.value.replace(/\D/g, ""))} hint="From Meta → WhatsApp → API setup" />
            <GlassButton type="submit" size="md" shape="rounded" className="h-9 px-3 self-start mt-[22px]" disabled={busy !== null || phoneId.length < 5}>
              {wa ? "Change" : "Connect"}
            </GlassButton>
          </form>
        ) : (
          <p className="text-12 text-ink-3">Only the owner can change this.</p>
        )}
      </div>
    </div>
  );
}

/** Settings card: sign in, create the business, switch on email and WhatsApp. */
export function LiveSettings() {
  const config = useLiveConfig();
  const session = useSession();
  const { me, error, reload } = useMe(Boolean(session));
  const biz = me?.businesses[0] ?? null;

  return (
    <Card>
      <CardHead
        title="Live messaging"
        meta="Send and receive real email and WhatsApp"
        action={
          session ? (
            <GlassButton size="sm" variant="ghost" leading={<LogOut />} onClick={async () => (await supabase())?.auth.signOut()}>
              Sign out
            </GlassButton>
          ) : undefined
        }
      />
      {config === null || (config.live && session === undefined) ? (
        <p className="text-12 text-ink-3">Checking the server…</p>
      ) : !config.live ? (
        <p className="text-13 text-ink-2">The server isn’t connected to its database yet, so this copy runs on demo data only. Once it is, you can sign in here.</p>
      ) : !session ? (
        <div className="space-y-3">
          <p className="text-13 text-ink-2">Sign in to send real messages from your own inbox. No password: we email you a one-time link.</p>
          <SignIn />
        </div>
      ) : error ? (
        <p className="text-13 text-danger">{error}</p>
      ) : !me ? (
        <p className="text-12 text-ink-3">Loading your account…</p>
      ) : !biz ? (
        <div className="space-y-3">
          <p className="text-13 text-ink-2">Signed in as {me.user.email}. Name your business to set up its inbox.</p>
          <CreateBusiness onDone={reload} />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-13 text-ink-2">
              <span className="text-ink">{biz.name}</span> · {me.user.email} · {biz.role === "owner" ? "Owner" : "Staff"}
            </p>
            <Link href="/app/inbox?live=1" className="text-12 text-accent-text hover:underline">
              Open live inbox →
            </Link>
          </div>
          <Channels key={biz.channels.map((c) => c.kind + c.active).join()} biz={biz} server={me.server} onChange={reload} />
          <p className="flex items-start gap-2 text-12 text-ink-3">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
            Keys for email and WhatsApp stay on the server. This device only holds your sign-in, and can only see your own business.
          </p>
        </div>
      )}
    </Card>
  );
}

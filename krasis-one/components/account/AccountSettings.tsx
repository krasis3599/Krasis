"use client";

import { useState } from "react";
import { Check, Copy, KeyRound, LogOut, Mail, MessageCircle, MonitorSmartphone, ShieldCheck, ShieldOff } from "lucide-react";
import { Card, CardHead, Page, Reveal, ScreenHeader } from "@/components/app/ui";
import { Appearance } from "@/components/app/Appearance";
import { CodeBoxes, SetPasswordStep } from "@/components/account/AuthScreens";
import { GlassButton } from "@/components/glass/GlassButton";
import { Sheet } from "@/components/glass/Sheet";
import { Switch } from "@/components/glass/Switch";
import { TextField } from "@/components/glass/Field";
import { useToast } from "@/components/glass/Toast";
import { api, supabase } from "@/lib/live/client";
import { useMe } from "@/lib/live/data";
import { signOutEverywhere, useAccount, type AccountInfo, type BrandInfo } from "@/lib/live/account";
import { cn } from "@/lib/cn";
import { usePerms } from "@/lib/live/seat";
import { DevicesCard, TeamCard } from "@/components/account/TeamSettings";
import { MailboxesCard } from "@/components/account/MailboxSettings";

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "—");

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

/** Switch on two-step sign-in: scan a QR code in an authenticator app, then confirm a code. */
function TwoStepSetup({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const toast = useToast();
  const refresh = useAccount((s) => s.refresh);
  const [factor, setFactor] = useState<{ id: string; qr: string; secret: string } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const start = async () => {
    setBusy(true);
    setProblem(null);
    const sb = await supabase();
    if (!sb) return setBusy(false);
    // Clear any half-finished setup first.
    const list = await sb.auth.mfa.listFactors();
    for (const f of list.data?.all ?? []) if (f.status !== "verified") await sb.auth.mfa.unenroll({ factorId: f.id });
    const { data, error } = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: `Krasis One ${new Date().toISOString().slice(0, 10)}` });
    setBusy(false);
    if (error || !data) return setProblem("Couldn't start. Try again in a minute.");
    setFactor({ id: data.id, qr: data.totp.qr_code, secret: data.totp.secret });
  };

  const confirm = async (value: string) => {
    if (!factor || value.length !== 6 || busy) return;
    setBusy(true);
    const sb = await supabase();
    const { error } = (await sb?.auth.mfa.challengeAndVerify({ factorId: factor.id, code: value })) ?? { error: new Error("off") };
    setBusy(false);
    if (error) {
      setCode("");
      return setProblem("That code didn't match. Use the newest code in the app.");
    }
    toast.show({ title: "Two-step sign-in is on", detail: "You'll enter a code from the app each time you sign in.", tone: "success" });
    onOpenChange(false);
    setFactor(null);
    setCode("");
    await refresh();
  };

  return (
    <Sheet
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) {
          setFactor(null);
          setCode("");
          setProblem(null);
        }
      }}
      title="Two-step sign-in"
      description="After your password, you'll also enter a 6-digit code from an authenticator app on your phone (Google Authenticator, Microsoft Authenticator, 1Password, or the iPhone's built-in Passwords app). Someone with only your password can't get in."
    >
      {!factor ? (
        <div className="space-y-3">
          {problem && <p className="text-13 text-danger">{problem}</p>}
          <GlassButton variant="primary" size="lg" wide className="w-full" loading={busy} onClick={() => void start()}>
            Set it up
          </GlassButton>
        </div>
      ) : (
        <div className="space-y-4">
          <ol className="space-y-1 text-13 text-ink-2">
            <li>1. Open your authenticator app and add an account.</li>
            <li>2. Scan this code, or type the key below.</li>
            <li>3. Enter the 6-digit code it shows.</li>
          </ol>
          <div className="flex flex-wrap items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={factor.qr} alt="QR code for your authenticator app" className="size-40 rounded-[12px] bg-paper p-2" />
            <div className="min-w-0 space-y-1">
              <p className="k1-label">Key</p>
              <Copyable text={factor.secret} />
            </div>
          </div>
          <CodeBoxes
            value={code}
            onChange={(v) => {
              setCode(v);
              setProblem(null);
              if (v.length === 6) void confirm(v);
            }}
            error={Boolean(problem)}
          />
          {problem && <p className="text-13 text-danger">{problem}</p>}
        </div>
      )}
    </Sheet>
  );
}

export function AccountSettings({ account, business }: { account: AccountInfo; business: BrandInfo }) {
  const toast = useToast();
  const state = useAccount((s) => s.state);
  const setPassword = useAccount((s) => s.setPassword);
  const refresh = useAccount((s) => s.refresh);
  const signOut = useAccount((s) => s.signOut);
  const twoStep = state.phase === "ready" && state.twoStep;
  const { me, reload } = useMe(true);
  const mine = me?.businesses.find((b) => b.id === business.id);
  const perms = usePerms();
  const owner = mine?.role === "owner";
  const seeChannels = perms.owner || perms.can("settings");
  const email = mine?.channels.find((c) => c.kind === "email");
  const wa = mine?.channels.find((c) => c.kind === "whatsapp");
  const [pwOpen, setPwOpen] = useState(false);
  const [twoOpen, setTwoOpen] = useState(false);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const setEmail = async (on: boolean) => {
    setBusy(true);
    try {
      await api("/api/channels", { businessId: business.id, kind: "email", on, replyTo: (replyTo ?? email?.email_reply_to ?? "").trim() || undefined });
      toast.show({ title: on ? "Email is on" : "Email is off", tone: "success" });
      await reload();
    } catch (e) {
      toast.show({ title: "Couldn't change email", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
    setBusy(false);
  };

  const turnOffTwoStep = async () => {
    if (!confirm("Turn off two-step sign-in? Your account will only be protected by your password.")) return;
    const sb = await supabase();
    const list = await sb?.auth.mfa.listFactors();
    let failed = !sb || Boolean(list?.error);
    for (const f of list?.data?.all ?? []) {
      const r = await sb!.auth.mfa.unenroll({ factorId: f.id });
      if (r.error) failed = true;
    }
    await sb?.auth.refreshSession();
    if (failed) toast.show({ title: "Couldn't turn off two-step sign-in", detail: "Sign out and in again with your code, then try once more.", tone: "warning" });
    else toast.show({ title: "Two-step sign-in is off", tone: "info" });
    await refresh();
  };

  return (
    <Page>
      <ScreenHeader label={business.name} title="Settings" sub="Your account, its security, and how you reach customers." />
      <div className="grid gap-3 lg:grid-cols-2">
        <Reveal i={0}>
          <Card className="h-full">
            <CardHead title="Account" />
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-13">
              <dt className="text-ink-3">Username</dt>
              <dd className="text-ink">@{account.username}</dd>
              {account.displayName && (
                <>
                  <dt className="text-ink-3">Name</dt>
                  <dd className="text-ink">{account.displayName}</dd>
                </>
              )}
              <dt className="text-ink-3">Brand</dt>
              <dd className="text-ink">
                {business.name}
                {business.city ? ` · ${business.city}` : ""}
              </dd>
              <dt className="text-ink-3">Last sign-in</dt>
              <dd className="text-ink">{date(account.lastSignInAt)}</dd>
              <dt className="text-ink-3">Password set</dt>
              <dd className="text-ink">{date(account.passwordChangedAt)}</dd>
            </dl>
            <p className="mt-3 text-12 text-ink-3">To change your username or brand details, ask Krasis.</p>
          </Card>
        </Reveal>

        <Reveal i={1}>
          <Card id="security" className="h-full">
            <CardHead title="Security" meta="Only you know your password." />
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2.5 text-13 text-ink">
                  <KeyRound className="size-4 text-ink-2" /> Password
                </span>
                <GlassButton size="sm" onClick={() => setPwOpen(true)}>
                  Change
                </GlassButton>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2.5 text-13 text-ink">
                  {twoStep ? <ShieldCheck className="size-4 text-success" /> : <ShieldOff className="size-4 text-ink-2" />}
                  <span>
                    Two-step sign-in
                    <span className={cn("block text-12", twoStep ? "text-success" : "text-ink-3")}>{twoStep ? "On" : "Off · recommended"}</span>
                  </span>
                </span>
                {twoStep ? (
                  <GlassButton size="sm" variant="ghost" onClick={() => void turnOffTwoStep()}>
                    Turn off
                  </GlassButton>
                ) : (
                  <GlassButton size="sm" variant="primary" onClick={() => setTwoOpen(true)}>
                    Turn on
                  </GlassButton>
                )}
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2.5 text-13 text-ink">
                  <MonitorSmartphone className="size-4 text-ink-2" /> Signed in elsewhere?
                </span>
                <GlassButton
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await signOutEverywhere();
                    await signOut("Signed out on every device.");
                  }}
                >
                  Sign out everywhere
                </GlassButton>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2.5 text-13 text-ink">
                  <LogOut className="size-4 text-ink-2" /> This device
                </span>
                <GlassButton size="sm" variant="ghost" onClick={() => void signOut()}>
                  Sign out
                </GlassButton>
              </div>
            </div>
            <p className="mt-3 text-12 text-ink-3">For safety you&apos;re signed out after 30 minutes without activity.</p>
          </Card>
        </Reveal>

        <Reveal i={2} className="lg:col-span-2">
          <DevicesCard />
        </Reveal>

        {perms.owner && (
          <Reveal i={3} className="lg:col-span-2">
            <TeamCard businessId={business.id} />
          </Reveal>
        )}

        {seeChannels && <Reveal i={4} className="lg:col-span-2">
          <Card id="channels">
            <CardHead title="Channels" meta="How messages reach your customers" />
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-[12px] bg-white/[0.03] p-3 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <p className="flex items-center gap-2 text-13 font-medium text-ink">
                    <Mail className="size-4 text-ink-2" /> Email
                  </p>
                  {me?.server.email && owner && perms.has("email") && <Switch hideLabel label="Email on" checked={Boolean(email?.active)} disabled={busy} onCheckedChange={(v) => void setEmail(v)} />}
                </div>
                {!me ? (
                  <p className="text-12 text-ink-3">Loading…</p>
                ) : !me.server.email ? (
                  <p className="text-12 text-ink-3">Krasis is still setting up email sending. It will be ready to switch on here.</p>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-12 text-ink-2">{email?.active ? "On. Emails go out with your brand's name." : "Off. Switch it on to send and receive email in your inbox."}</p>
                    {me.server.emailTestMode && <p className="text-12 text-warning">Test mode: until Krasis finishes setting up its sending domain, email only reaches Krasis&apos;s own address.</p>}
                    {email?.email_inbound && (
                      <div className="space-y-1">
                        <p className="text-12 text-ink-2">Customer replies come back to this private address. You can also forward your own business email to it:</p>
                        <Copyable text={email.email_inbound} />
                      </div>
                    )}
                    {owner && email?.active && (
                      <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => (e.preventDefault(), void setEmail(true))}>
                        <TextField className="min-w-[180px] flex-1" label="Your own email for replies (optional)" type="email" value={replyTo ?? email.email_reply_to ?? ""} onChange={(e) => setReplyTo(e.target.value)} placeholder="hello@yourbrand.in" />
                        <GlassButton type="submit" size="md" shape="rounded" className="h-9 px-3" disabled={busy}>
                          Save
                        </GlassButton>
                      </form>
                    )}
                  </div>
                )}
              </div>
              <div className="rounded-[12px] bg-white/[0.03] p-3 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <p className="flex items-center gap-2 text-13 font-medium text-ink">
                    <MessageCircle className="size-4 text-ink-2" /> WhatsApp
                  </p>
                  <span className="flex items-center gap-1.5 text-12 text-ink-2">
                    <span className={cn("size-1.5 rounded-full", wa?.active ? "bg-success" : "bg-white/25")} aria-hidden />
                    {wa?.active ? (wa.display_phone ?? "Connected") : "Not connected"}
                  </span>
                </div>
                <p className="text-12 text-ink-2">
                  {wa?.active
                    ? "Your WhatsApp Business number is connected. Messages to it arrive in your inbox."
                    : "Krasis connects your WhatsApp Business number for you. You'll need the phone with that number nearby to receive a one-time code."}
                </p>
              </div>
            </div>
          </Card>
        </Reveal>}

        {seeChannels && (
          <Reveal i={5} className="lg:col-span-2">
            <MailboxesCard businessId={business.id} />
          </Reveal>
        )}

        <Reveal i={6} className="lg:col-span-2">
          <Card>
            <Appearance />
          </Card>
        </Reveal>
      </div>

      <Sheet open={pwOpen} onOpenChange={setPwOpen} title="Change password">
        <SetPasswordStep
          account={account}
          business={business}
          needCurrent
          title="New password"
          sub="Changing it signs you out on every other device."
          onCancel={() => setPwOpen(false)}
          onSave={async (next, current) => {
            await setPassword(next, current);
            toast.show({ title: "Password changed", detail: "Other devices have been signed out.", tone: "success" });
            setPwOpen(false);
          }}
        />
      </Sheet>
      <TwoStepSetup open={twoOpen} onOpenChange={setTwoOpen} />
    </Page>
  );
}

"use client";

import { useMemo, useState } from "react";
import { usePerms } from "@/lib/live/seat";
import { Mail, MessageCircle, Plus, Search, UserPlus } from "lucide-react";
import { Card, Page, Reveal, ScreenHeader } from "@/components/app/ui";
import { GlassButton } from "@/components/glass/GlassButton";
import { Sheet } from "@/components/glass/Sheet";
import { Switch } from "@/components/glass/Switch";
import { TextField } from "@/components/glass/Field";
import { useToast } from "@/components/glass/Toast";
import { api } from "@/lib/live/client";
import { contactLabel, useCustomers, type LiveCustomer } from "@/lib/live/data";
import { shortWhen } from "@/components/account/LiveHome";

function AddCustomer({ open, onOpenChange, businessId }: { open: boolean; onOpenChange: (o: boolean) => void; businessId: string }) {
  const toast = useToast();
  const [f, setF] = useState({ name: "", email: "", phone: "", optIn: false });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await api<{ created: boolean }>("/api/contacts", { businessId, name: f.name.trim() || undefined, email: f.email.trim() || undefined, phone: f.phone.trim() || undefined, whatsappOptIn: f.optIn && Boolean(f.phone.trim()) });
      toast.show({ title: r.created ? "Customer added" : "Customer updated", tone: "success" });
      setF({ name: "", email: "", phone: "", optIn: false });
      onOpenChange(false);
    } catch (e) {
      toast.show({ title: "Couldn't save", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
    setBusy(false);
  };
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Add a customer"
      description="Add someone who has asked to hear from you. New-customer automations run for them too."
      footer={
        <GlassButton variant="primary" size="lg" wide className="w-full" loading={busy} disabled={!f.email.trim() && !f.phone.trim()} onClick={save}>
          Save customer
        </GlassButton>
      }
    >
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <TextField label="Name" value={f.name} maxLength={120} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="off" />
        <TextField label="Email" type="email" value={f.email} maxLength={254} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="off" />
        <TextField label="WhatsApp number" inputMode="tel" value={f.phone} maxLength={24} onChange={(e) => setF({ ...f, phone: e.target.value })} hint="Indian numbers need no country code. Others start with +." autoComplete="off" />
        {f.phone.trim() && (
          <Switch checked={f.optIn} onCheckedChange={(v) => setF({ ...f, optIn: v })} label="They agreed to WhatsApp messages" description="WhatsApp only allows business messages to people who said yes. Keep a note of how they agreed." />
        )}
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}

function Row({ c, businessId }: { c: LiveCustomer; businessId: string }) {
  const toast = useToast();
  const canEdit = usePerms().can("customers", "edit");
  const [busy, setBusy] = useState(false);
  const set = async (patch: { whatsappOptIn?: boolean; emailOptOut?: boolean }) => {
    setBusy(true);
    try {
      await api("/api/contacts/prefs", { businessId, contactId: c.id, ...patch });
    } catch (e) {
      toast.show({ title: "Couldn't change that", detail: e instanceof Error ? e.message : undefined, tone: "warning" });
    }
    setBusy(false);
  };
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
      <span className="min-w-[180px] flex-1">
        <span className="block truncate text-13 font-medium text-ink">{contactLabel(c)}</span>
        <span className="flex flex-wrap gap-x-3 text-12 text-ink-2">
          {c.email && (
            <span className="flex items-center gap-1">
              <Mail className="size-3" /> {c.email}
            </span>
          )}
          {c.phone && (
            <span className="flex items-center gap-1">
              <MessageCircle className="size-3" /> +{c.phone}
            </span>
          )}
        </span>
      </span>
      <span className="flex flex-wrap items-center gap-4">
        {c.phone && <Switch checked={c.whatsapp_opt_in} disabled={busy || !canEdit} onCheckedChange={(v) => void set({ whatsappOptIn: v })} label="WhatsApp OK" />}
        {c.email && <Switch checked={!c.email_opt_out} disabled={busy || !canEdit} onCheckedChange={(v) => void set({ emailOptOut: !v })} label="Emails OK" />}
        <span className="w-16 text-right text-11 text-ink-3">{shortWhen(c.created_at)}</span>
      </span>
    </li>
  );
}

export function LiveCustomers({ biz }: { biz: { id: string; name: string } }) {
  const canEdit = usePerms().can("customers", "edit");
  const customers = useCustomers(biz.id);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (customers ?? []).filter((c) => !s || [c.name, c.email, c.phone].some((v) => v?.toLowerCase().includes(s)));
  }, [customers, q]);

  return (
    <Page>
      <ScreenHeader
        label={customers ? `${customers.length} ${customers.length === 1 ? "customer" : "customers"}` : "Customers"}
        title="Customers"
        sub="Everyone who has emailed or WhatsApped you, and anyone you add."
        actions={
          canEdit ? (
            <GlassButton variant="primary" size="md" leading={<Plus />} onClick={() => setAdding(true)}>
              Add customer
            </GlassButton>
          ) : undefined
        }
      />
      <Reveal i={0}>
        <label className="mb-3 flex h-9 items-center gap-2 rounded-[10px] bg-white/[0.05] px-3 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)] focus-within:shadow-[inset_0_0_0_1px_var(--k1-accent)]">
          <Search className="size-3.5 text-ink-3" />
          <span className="sr-only">Search customers</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, email or number" className="h-full flex-1 bg-transparent text-13 text-ink outline-none placeholder:text-ink-3" />
        </label>
      </Reveal>
      <Reveal i={1}>
        <Card className="p-0">
          {customers === null ? (
            <p className="py-10 text-center text-12 text-ink-3">Loading…</p>
          ) : list.length === 0 ? (
            <div className="space-y-3 py-10 text-center">
              <UserPlus className="mx-auto size-6 text-ink-3" />
              <p className="text-13 text-ink-2">{customers.length ? "No one matches that search." : "No customers yet. They appear here when they first write to you."}</p>
            </div>
          ) : (
            <ul className="divide-y divide-white/[0.06]">
              {list.map((c) => (
                <Row key={c.id} c={c} businessId={biz.id} />
              ))}
            </ul>
          )}
        </Card>
      </Reveal>
      <p className="mt-3 px-1 text-12 text-ink-3">When a customer replies “stop”, Krasis One switches off automated messages to them by itself.</p>
      <AddCustomer open={adding} onOpenChange={setAdding} businessId={biz.id} />
    </Page>
  );
}

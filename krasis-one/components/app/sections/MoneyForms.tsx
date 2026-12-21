"use client";

import { useState, type ReactNode } from "react";
import { Camera, FileText, Plus, Save, Send, Trash2 } from "lucide-react";
import { GlassButton } from "@/components/glass/GlassButton";
import { Sheet } from "@/components/glass/Sheet";
import { Switch } from "@/components/glass/Switch";
import { useToast } from "@/components/glass/Toast";
import { useDemo } from "@/lib/store/demo";
import { GST_RATE, expenseCategories, invoiceTotals, jobs, type Expense, type Invoice } from "@/lib/mock/operations";
import { inr } from "@/lib/format/money";
import { cn } from "@/lib/cn";
import { pick } from "@/lib/tenant";

export const fieldCls =
  "w-full rounded-[10px] bg-white/[0.05] px-2.5 text-13 text-ink outline-none shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)] focus:shadow-[inset_0_0_0_1px_var(--k1-accent)] placeholder:text-ink-3";

function Choice({ on, children, onClick }: { on: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "h-8 rounded-full px-3 text-12 transition-colors",
        on ? "bg-accent text-accent-ink" : "bg-white/[0.06] text-ink-2 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)] hover:bg-white/[0.1] hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

const num = (v: string) => {
  const n = Number(v.replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

/* ───────────────────────── New invoice ───────────────────────── */

type Line = { key: number; name: string; qty: string; rate: string };
const blankLine = (key: number): Line => ({ key, name: "", qty: "1", rate: "" });

/** Clients from past jobs, so the common ones are one tap. */
const knownClients = Array.from(new Set(jobs.map((j) => j.client))).slice(0, 5);
const DUE = [7, 15, 30] as const;

export function NewInvoiceSheet({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: (inv: Invoice) => void }) {
  const addInvoice = useDemo((s) => s.addInvoice);
  const toast = useToast();
  const [client, setClient] = useState("");
  const [lines, setLines] = useState<Line[]>([blankLine(1)]);
  const [due, setDue] = useState<number>(15);
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);

  const items = lines.filter((l) => l.name.trim() && num(l.rate) > 0).map((l) => ({ name: l.name.trim(), qty: num(l.qty) || 1, rate: num(l.rate) }));
  const t = invoiceTotals(items);
  const ready = client.trim().length > 0 && items.length > 0;

  const patch = (key: number, p: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...p } : l)));
  const reset = () => {
    setClient("");
    setLines([blankLine(1)]);
    setDue(15);
    setNote("");
    setTried(false);
  };
  const save = (send: boolean) => {
    setTried(true);
    if (!ready) return;
    const inv = addInvoice({ client: client.trim(), amount: t.total, issuedDaysAgo: 0, dueInDays: due, status: send ? "sent" : "draft", reminders: 0, items, note: note.trim() || undefined });
    toast.show({ title: send ? `${inv.number} sent` : `${inv.number} saved as a draft`, detail: send ? `${inr(inv.amount)} to ${inv.client} on WhatsApp and email, with a UPI link` : `${inr(inv.amount)} · ${inv.client}`, tone: "success" });
    onCreated(inv);
    reset();
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="New invoice" description={`A GST invoice with ${Math.round(GST_RATE * 100)}% GST added. Save it as a draft or send it with a UPI link.`} detents={[0.92]}>
      <div className="space-y-5 pb-2">
        <div>
          <label className="block">
            <span className="k1-label">Bill to</span>
            <input
              value={client}
              onChange={(e) => setClient(e.target.value)}
              maxLength={60}
              placeholder="Client or company name"
              aria-invalid={tried && !client.trim()}
              className={cn(fieldCls, "mt-2 h-9", tried && !client.trim() && "shadow-[inset_0_0_0_1px_var(--k1-danger)]")}
            />
          </label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {knownClients.map((c) => (
              <Choice key={c} on={client === c} onClick={() => setClient(c)}>
                {c}
              </Choice>
            ))}
          </div>
        </div>

        <div>
          <p className="k1-label mb-2">Items</p>
          <div className="space-y-2">
            <div className="grid grid-cols-[minmax(0,1fr)_56px_88px_32px] gap-2 px-0.5 text-11 text-ink-3 max-sm:hidden">
              <span>What</span>
              <span>Qty</span>
              <span>Rate (₹)</span>
              <span />
            </div>
            {lines.map((l, i) => (
              <div key={l.key} className="grid grid-cols-[minmax(0,1fr)_56px_88px_32px] gap-2">
                <input value={l.name} onChange={(e) => patch(l.key, { name: e.target.value })} maxLength={60} placeholder={i === 0 ? pick("e.g. Brunch buffet, per guest", "e.g. Premium website") : "Another item"} aria-label={`Item ${i + 1}`} className={cn(fieldCls, "h-9")} />
                <input value={l.qty} onChange={(e) => patch(l.key, { qty: e.target.value })} inputMode="decimal" aria-label={`Quantity ${i + 1}`} className={cn(fieldCls, "k1-num h-9 text-right")} />
                <input value={l.rate} onChange={(e) => patch(l.key, { rate: e.target.value })} inputMode="decimal" placeholder="0" aria-label={`Rate ${i + 1}`} className={cn(fieldCls, "k1-num h-9 text-right")} />
                <button
                  type="button"
                  aria-label={`Remove item ${i + 1}`}
                  disabled={lines.length === 1}
                  onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                  className="grid size-9 place-items-center rounded-[10px] text-ink-3 hover:bg-white/[0.07] hover:text-ink disabled:opacity-30"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setLines((ls) => [...ls, blankLine(Date.now())])} disabled={lines.length >= 12} className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-12 text-accent-text hover:bg-white/[0.06] disabled:opacity-40">
            <Plus className="size-3.5" /> Add an item
          </button>
          {tried && items.length === 0 && <p className="mt-1 text-12 text-danger">Add at least one item with a rate.</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="k1-label mb-2">Payment due</p>
            <div className="flex flex-wrap gap-1.5">
              {DUE.map((d) => (
                <Choice key={d} on={due === d} onClick={() => setDue(d)}>
                  In {d} days
                </Choice>
              ))}
            </div>
          </div>
          <label className="block">
            <span className="k1-label">Note (optional)</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder={pick("e.g. For the 14 Dec team brunch", "e.g. 50% on design approval, 50% at launch")} className={cn(fieldCls, "mt-2 h-9")} />
          </label>
        </div>

        <div className="k1-surface rounded-[12px] px-4 py-3">
          <dl className="space-y-1.5 text-13">
            <div className="flex justify-between gap-3 text-ink-2">
              <dt>Subtotal</dt>
              <dd className="k1-num">{inr(t.sub)}</dd>
            </div>
            <div className="flex justify-between gap-3 text-ink-2">
              <dt>GST {Math.round(GST_RATE * 100)}% (CGST + SGST)</dt>
              <dd className="k1-num">{inr(t.gst)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-white/[0.06] pt-1.5 font-semibold text-ink">
              <dt>Total</dt>
              <dd className="k1-num text-15">{inr(t.total)}</dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-wrap justify-end gap-2 border-t border-white/[0.06] pt-4">
          <GlassButton size="md" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </GlassButton>
          <GlassButton size="md" variant="secondary" leading={<Save />} onClick={() => save(false)}>
            Save draft
          </GlassButton>
          <GlassButton size="md" variant="primary" leading={<Send />} onClick={() => save(true)}>
            Send with UPI link
          </GlassButton>
        </div>
      </div>
    </Sheet>
  );
}

/* ───────────────────────── New bill ───────────────────────── */

const CATEGORIES: Expense["category"][] = expenseCategories;
const GST_RATES = [0, 5, 12, 18] as const;

export function NewBillSheet({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: (e: Expense) => void }) {
  const addExpense = useDemo((s) => s.addExpense);
  const toast = useToast();
  const [vendor, setVendor] = useState("");
  const [category, setCategory] = useState<Expense["category"]>(CATEGORIES[0]!);
  const [amount, setAmount] = useState("");
  const [rate, setRate] = useState<number>(pick(5, 18));
  const [paid, setPaid] = useState(false);
  const [note, setNote] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [tried, setTried] = useState(false);

  const total = num(amount);
  // The bill total includes GST: claimable GST = total − total / (1 + rate).
  const gst = rate ? Math.round(total - total / (1 + rate / 100)) : 0;
  const ready = vendor.trim().length > 0 && total > 0;

  const reset = () => {
    setVendor("");
    setCategory(CATEGORIES[0]!);
    setAmount("");
    setRate(5);
    setPaid(false);
    setNote("");
    setPhoto(null);
    setTried(false);
  };
  const save = () => {
    setTried(true);
    if (!ready) return;
    const e = addExpense({ vendor: vendor.trim(), category, amount: Math.round(total), gst, dayOffset: 0, status: paid ? "paid" : "review", fromPhoto: Boolean(photo), note: [note.trim(), photo && `Photo: ${photo}`].filter(Boolean).join(" · ") || undefined });
    toast.show({ title: "Bill added", detail: `${e.vendor} · ${inr(e.amount)}${gst ? ` · ${inr(gst)} GST to claim` : ""}`, tone: "success" });
    onCreated(e);
    reset();
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Add a bill" description="Type it in, or attach the photo. It goes into Expenses and your GST credit." detents={[0.92]}>
      <div className="space-y-5 pb-2">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="k1-label">From</span>
            <input
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              maxLength={60}
              placeholder={pick("Supplier or shop", "Vendor, app or freelancer")}
              aria-invalid={tried && !vendor.trim()}
              className={cn(fieldCls, "mt-2 h-9", tried && !vendor.trim() && "shadow-[inset_0_0_0_1px_var(--k1-danger)]")}
            />
          </label>
          <label className="block">
            <span className="k1-label">Total on the bill (₹, with GST)</span>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              placeholder="0"
              aria-invalid={tried && total <= 0}
              className={cn(fieldCls, "k1-num mt-2 h-9", tried && total <= 0 && "shadow-[inset_0_0_0_1px_var(--k1-danger)]")}
            />
          </label>
        </div>

        <div>
          <p className="k1-label mb-2">Category</p>
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((c) => (
              <Choice key={c} on={category === c} onClick={() => setCategory(c)}>
                {c}
              </Choice>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <p className="k1-label">GST on the bill</p>
            <p className="k1-num text-12 text-ink-2">{gst ? `${inr(gst)} you can claim` : "Nothing to claim"}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {GST_RATES.map((r) => (
              <Choice key={r} on={rate === r} onClick={() => setRate(r)}>
                {r ? `${r}%` : "No GST"}
              </Choice>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="k1-label">Note (optional)</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder={pick("e.g. Extra milk for the weekend", "e.g. 3 Figma seats for December")} className={cn(fieldCls, "mt-2 h-9")} />
          </label>
          <div>
            <span className="k1-label">Photo (optional)</span>
            <label className="mt-2 flex h-9 cursor-pointer items-center gap-2 rounded-[10px] bg-white/[0.05] px-2.5 text-13 text-ink-2 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)] hover:text-ink focus-within:shadow-[inset_0_0_0_1px_var(--k1-accent)]">
              <Camera className="size-4 shrink-0" />
              <span className="truncate">{photo ?? "Attach a photo of the bill"}</span>
              <input type="file" accept="image/*,application/pdf" capture="environment" className="sr-only" onChange={(e) => setPhoto(e.target.files?.[0]?.name ?? null)} />
            </label>
          </div>
        </div>

        <Switch checked={paid} onCheckedChange={setPaid} label="Already paid" description={paid ? "Filed as paid" : "Waits in “To check” so you can approve it"} />

        <div className="flex justify-end gap-2 border-t border-white/[0.06] pt-4">
          <GlassButton size="md" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </GlassButton>
          <GlassButton size="md" variant="primary" leading={<FileText />} onClick={save}>
            Add bill
          </GlassButton>
        </div>
      </div>
    </Sheet>
  );
}

"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import { GlassButton } from "@/components/glass/GlassButton";
import { Segmented } from "@/components/glass/Segmented";
import { Sheet } from "@/components/glass/Sheet";
import { useToast } from "@/components/glass/Toast";
import { Card } from "@/components/app/ui";
import { useDemo } from "@/lib/store/demo";
import { useMediaQuery } from "@/lib/hooks/useMediaQuery";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/cn";

export type Tone = "neutral" | "accent" | "success" | "warning" | "danger" | "info" | "muted";

export const toneDot: Record<Tone, string> = {
  neutral: "bg-white/60",
  accent: "bg-accent",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
  muted: "bg-white/25",
};
export const toneText: Record<Tone, string> = {
  neutral: "text-ink-2",
  accent: "text-accent-text",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-info",
  muted: "text-ink-3",
};

export function StatusTag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-12 whitespace-nowrap", toneText[tone])}>
      <i className={cn("size-1.5 shrink-0 rounded-full", toneDot[tone])} />
      {children}
    </span>
  );
}

/** Thin strip of numbers at the top of a screen. */
export function StatStrip({ stats }: { stats: { label: string; value: ReactNode; tone?: Tone; hint?: string }[] }) {
  return (
    <div className="k1-scroll mb-3 flex gap-px overflow-x-auto rounded-card bg-white/[0.06] shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.06)]">
      {stats.map((s) => (
        <div key={s.label} className="min-w-[128px] flex-1 bg-[var(--k1-tile)] px-3 py-2.5">
          <p className="k1-label">{s.label}</p>
          <p className={cn("k1-num mt-0.5 text-20 font-semibold text-ink", s.tone && s.tone !== "neutral" && toneText[s.tone])}>{s.value}</p>
          {s.hint && <p className="mt-0.5 truncate text-11 text-ink-3">{s.hint}</p>}
        </div>
      ))}
    </div>
  );
}

export function KV({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-center justify-between gap-3 py-2">
          <dt className="text-12 text-ink-3">{k}</dt>
          <dd className="k1-num text-right text-12 text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export type Column<R> = { key: string; label: string; render: (r: R) => ReactNode; align?: "right"; hide?: "sm" | "md" | "lg"; width?: string };
export type Action<R> = {
  label: string;
  icon?: ReactNode;
  primary?: boolean;
  when?: (r: R) => boolean;
  /** Return a patch for the row, plus what to tell the owner. */
  run: (r: R) => { patch?: Partial<R>; toast: string; detail?: string; log?: string };
};

export type DataSpec<R> = {
  noun: string;
  rows: R[];
  id: (r: R) => string;
  title: (r: R) => string;
  subtitle?: (r: R) => ReactNode;
  status: (r: R) => string;
  statuses: { value: string; label: string; tone: Tone }[];
  columns: Column<R>[];
  search: (r: R) => string;
  /** Board (kanban) view grouped by status. */
  board?: { meta: (r: R) => ReactNode; foot?: (r: R) => ReactNode; total?: (rows: R[]) => ReactNode };
  detail: (r: R) => ReactNode;
  actions?: Action<R>[];
  empty?: string;
  /** Rows live in a store: patches go here and `rows` is read fresh on every render. */
  onPatch?: (r: R, patch: Partial<R>) => void;
};

/**
 * One engine for list-shaped screens (invoices, quotes, jobs, calls…): search, status
 * filter, table or board, and a detail panel whose actions really change the row.
 */
export function DataView<R>({ spec, defaultView = "table", onRows, select }: { spec: DataSpec<R>; defaultView?: "table" | "board"; onRows?: (rows: R[]) => ReactNode; select?: { id: string | null; at: number } }) {
  const [local, setRows] = useState(spec.rows);
  const rows = spec.onPatch ? spec.rows : local;
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [view, setView] = useState<"table" | "board">(spec.board ? defaultView : "table");
  const [sel, setSel] = useState<string | null>(null);
  // A parent can open a row (e.g. one it just created): a new `select.at` selects it once.
  const [seenSelect, setSeenSelect] = useState(select?.at);
  if (select && select.at !== seenSelect) {
    setSeenSelect(select.at);
    setSel(select.id);
    setFilter("all");
    setQ("");
  }
  const wide = useMediaQuery("(min-width: 1024px)", true);
  const toast = useToast();
  const log = useDemo((s) => s.log);

  const statusOf = (r: R) => spec.statuses.find((s) => s.value === spec.status(r)) ?? spec.statuses[0]!;
  const shown = rows.filter((r) => (filter === "all" || spec.status(r) === filter) && (!q || spec.search(r).toLowerCase().includes(q.toLowerCase())));
  const selected = rows.find((r) => spec.id(r) === sel) ?? null;

  const run = (a: Action<R>, r: R) => {
    const out = a.run(r);
    if (out.patch && spec.onPatch) spec.onPatch(r, out.patch);
    else if (out.patch) setRows((all) => all.map((x) => (spec.id(x) === spec.id(r) ? { ...x, ...out.patch } : x)));
    toast.show({ title: out.toast, detail: out.detail, tone: "success" });
    if (out.log) log(out.log, "site");
  };

  const detail = selected && (
    <div>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-14 font-semibold text-ink">{spec.title(selected)}</p>
          <div className="mt-1">
            <StatusTag tone={statusOf(selected).tone}>{statusOf(selected).label}</StatusTag>
          </div>
        </div>
        <button type="button" onClick={() => setSel(null)} aria-label="Close details" className="grid size-7 place-items-center rounded-[8px] text-ink-3 hover:bg-white/[0.07] hover:text-ink max-lg:hidden">
          <X className="size-4" />
        </button>
      </div>
      <div className="mt-3">{spec.detail(selected)}</div>
      {spec.actions && (
        <div className="mt-4 grid gap-1.5">
          {spec.actions
            .filter((a) => !a.when || a.when(selected))
            .map((a) => (
              <GlassButton key={a.label} size="sm" variant={a.primary ? "primary" : "secondary"} leading={a.icon} className="w-full" onClick={() => run(a, selected)}>
                {a.label}
              </GlassButton>
            ))}
        </div>
      )}
    </div>
  );

  const counts = Object.fromEntries(spec.statuses.map((s) => [s.value, rows.filter((r) => spec.status(r) === s.value).length]));

  return (
    <>
      {onRows?.(rows)}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <label className="flex h-8 min-w-[200px] flex-1 items-center gap-2 rounded-[10px] bg-white/[0.05] px-2.5 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.08)] focus-within:shadow-[inset_0_0_0_1px_var(--k1-accent)] sm:max-w-[280px]">
          <Search className="size-3.5 text-ink-3" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${spec.noun}`} aria-label={`Search ${spec.noun}`} className="h-full min-w-0 flex-1 bg-transparent text-13 text-ink outline-none placeholder:text-ink-3" />
        </label>
        <div className="k1-scroll flex max-w-full gap-1 overflow-x-auto" role="tablist" aria-label="Filter by status">
          {[{ value: "all", label: "All", tone: "neutral" as Tone }, ...spec.statuses].map((s) => (
            <button
              key={s.value}
              type="button"
              role="tab"
              aria-selected={filter === s.value}
              onClick={() => setFilter(s.value)}
              className={cn("inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[8px] px-2.5 text-12", filter === s.value ? "bg-white/[0.1] text-ink" : "text-ink-2 hover:bg-white/[0.05]")}
            >
              {s.value !== "all" && <i className={cn("size-1.5 rounded-full", toneDot[s.tone])} />}
              {s.label}
              <span className="k1-num text-ink-3">{s.value === "all" ? rows.length : counts[s.value]}</span>
            </button>
          ))}
        </div>
        {spec.board && (
          <Segmented
            size="sm"
            className="ml-auto"
            ariaLabel="View"
            value={view}
            onChange={setView}
            options={[
              { value: "table", label: "Table" },
              { value: "board", label: "Board" },
            ]}
          />
        )}
      </div>

      {/* The board needs the width; it only gives up a column for the detail once something is picked. */}
      <div className={cn("grid grid-cols-[minmax(0,1fr)] gap-3", wide && (view === "table" || selected) && "lg:grid-cols-[minmax(0,1fr)_288px]")}>
        <div className="min-w-0">
          {view === "table" ? (
            <Card className="overflow-hidden p-0">
              <div className="k1-scroll overflow-x-auto">
                <table className="w-full border-collapse text-13">
                  <thead>
                    <tr className="border-b border-white/[0.06]">
                      {spec.columns.map((c) => (
                        <th
                          key={c.key}
                          scope="col"
                          style={{ width: c.width }}
                          className={cn(
                            "k1-label px-3 py-2 text-left font-normal whitespace-nowrap",
                            c.align === "right" && "text-right",
                            c.hide === "sm" && "max-sm:hidden",
                            c.hide === "md" && "max-md:hidden",
                            c.hide === "lg" && "max-lg:hidden",
                          )}
                        >
                          {c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => {
                      const id = spec.id(r);
                      return (
                        <tr
                          key={id}
                          tabIndex={0}
                          aria-selected={sel === id}
                          onClick={() => setSel(id)}
                          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setSel(id))}
                          className={cn("cursor-pointer border-b border-white/[0.04] outline-none last:border-b-0 focus-visible:bg-white/[0.06]", sel === id ? "bg-white/[0.08]" : "hover:bg-white/[0.035]")}
                        >
                          {spec.columns.map((c) => (
                            <td
                              key={c.key}
                              className={cn(
                                "px-3 py-2 align-middle text-ink",
                                c.align === "right" && "k1-num text-right",
                                c.hide === "sm" && "max-sm:hidden",
                                c.hide === "md" && "max-md:hidden",
                                c.hide === "lg" && "max-lg:hidden",
                              )}
                            >
                              {c.render(r)}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {shown.length === 0 && <p className="px-3 py-10 text-center text-12 text-ink-3">{spec.empty ?? `No ${spec.noun} match.`}</p>}
              </div>
            </Card>
          ) : (
            <div className="k1-scroll flex gap-2 overflow-x-auto pb-1">
              {spec.statuses
                .filter((s) => filter === "all" || filter === s.value)
                .map((s) => {
                  const col = shown.filter((r) => spec.status(r) === s.value);
                  return (
                    <section key={s.value} className="w-[232px] shrink-0 rounded-card bg-white/[0.025] p-1.5 shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.05)]" aria-label={s.label}>
                      <header className="flex items-center justify-between px-1.5 pt-1 pb-2">
                        <StatusTag tone={s.tone}>{s.label}</StatusTag>
                        <span className="k1-num text-11 text-ink-3">{spec.board?.total ? spec.board.total(col) : col.length}</span>
                      </header>
                      <div className="space-y-1.5">
                        <AnimatePresence initial={false}>
                          {col.map((r) => {
                            const id = spec.id(r);
                            return (
                              <motion.button
                                layout
                                key={id}
                                type="button"
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0 }}
                                transition={spring.snappy}
                                onClick={() => setSel(id)}
                                className={cn(
                                  "block w-full rounded-[10px] bg-[rgb(26_26_29)] p-2.5 text-left shadow-[inset_0_0_0_1px_rgb(var(--k1-fg)/0.07)] outline-none focus-visible:shadow-[inset_0_0_0_1.5px_var(--k1-accent)]",
                                  sel === id && "shadow-[inset_0_0_0_1.5px_rgb(var(--k1-fg)/0.5)]",
                                )}
                              >
                                <p className="truncate text-13 font-medium text-ink">{spec.title(r)}</p>
                                <div className="mt-0.5 text-12 text-ink-3">{spec.board!.meta(r)}</div>
                                {spec.board?.foot && <div className="mt-2 text-12">{spec.board.foot(r)}</div>}
                              </motion.button>
                            );
                          })}
                        </AnimatePresence>
                        {col.length === 0 && <p className="px-1.5 py-4 text-center text-11 text-ink-3">Nothing here</p>}
                      </div>
                    </section>
                  );
                })}
            </div>
          )}
        </div>
        {wide && (
          <AnimatePresence mode="wait" initial={false}>
            {selected ? (
              <motion.div key={spec.id(selected)} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={spring.snappy}>
                <Card className="lg:sticky lg:top-0">{detail}</Card>
              </motion.div>
            ) : view === "table" ? (
              <motion.div key="none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Card className="grid min-h-[160px] place-items-center text-center">
                  <p className="k1-serif text-24 text-ink-3">Pick one to see more.</p>
                </Card>
              </motion.div>
            ) : null}
          </AnimatePresence>
        )}
      </div>
      {!wide && (
        <Sheet open={!!selected} onOpenChange={(o) => !o && setSel(null)} title={selected ? spec.title(selected) : ""} detents={[0.65, 0.92]}>
          {detail}
        </Sheet>
      )}
    </>
  );
}

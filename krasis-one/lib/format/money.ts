const inrFmt = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const inrFmt2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** ₹1,25,000 — Indian digit grouping, no decimals by default. */
export function inr(value: number, opts: { decimals?: boolean; sign?: boolean } = {}): string {
  const abs = Math.abs(value);
  const body = (opts.decimals ? inrFmt2 : inrFmt).format(opts.decimals ? abs : Math.round(abs));
  const sign = value < 0 ? "−" : opts.sign && value > 0 ? "+" : "";
  return `${sign}₹${body}`;
}

/** Plain Indian grouping without the rupee sign: 1,25,000 */
export function num(value: number): string {
  return inrFmt.format(Math.round(value));
}

/** Compact: ₹1.4L, ₹2.3Cr, ₹38.4K */
export function inrCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "−" : "";
  const trim = (n: number) => (Math.round(n * 10) / 10).toString().replace(/\.0$/, "");
  if (abs >= 1e7) return `${sign}₹${trim(abs / 1e7)}Cr`;
  if (abs >= 1e5) return `${sign}₹${trim(abs / 1e5)}L`;
  if (abs >= 1e3) return `${sign}₹${trim(abs / 1e3)}K`;
  return `${sign}₹${Math.round(abs)}`;
}

export function pct(value: number, digits = 0): string {
  return `${(value * 100).toFixed(digits)}%`;
}

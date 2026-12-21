import { earnings } from "@/lib/mock/emberOak";

/**
 * A year of "Krasis One made you" revenue, by day, for the Home yearly view.
 *
 * It is built backwards from the figures shown elsewhere so nothing disagrees:
 *  - this week's seven days are exactly `earnings.daily`;
 *  - each of the last 12 weeks adds up to `earnings.trend`;
 *  - older weeks taper off gently (the business was smaller before), with a fixed,
 *    seeded wobble so the numbers never change between visits.
 * Weeks run Monday–Sunday and "this week" ends on the most recent Sunday.
 */

export type Day = { date: Date; amount: number };
export type Month = { key: string; label: string; long: string; partial: boolean; total: number; days: Day[] };

const DAY = 86_400_000;
/** Share of a week's revenue on each weekday, Mon → Sun, from this week's real split. */
const weights = (() => {
  const t = earnings.daily.reduce((s, d) => s + d.amount, 0);
  return earnings.daily.map((d) => d.amount / t);
})();

/** Small deterministic noise in [-1, 1]. */
function wobble(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

/** Total for the week `k` weeks before this one (0 = this week), in rupees. */
function weekTotal(k: number): number {
  const trend = earnings.trend;
  if (k < trend.length) return Math.round(trend[trend.length - 1 - k]! * 1000);
  const oldest = trend[0]! * 1000;
  const back = k - (trend.length - 1);
  return Math.round(oldest * Math.pow(0.988, back) * (1 + 0.07 * wobble(k)));
}

/** Split a week's total over its days, rounded to ₹10, summing exactly to the total. */
function weekDays(k: number): number[] {
  if (k === 0) return earnings.daily.map((d) => d.amount);
  const total = weekTotal(k);
  const raw = weights.map((w, i) => w * total * (1 + 0.06 * wobble(k * 7 + i)));
  const s = raw.reduce((a, b) => a + b, 0);
  const days = raw.map((v) => Math.round((v / s) * total / 10) * 10);
  days[6]! += total - days.reduce((a, b) => a + b, 0);
  return days;
}

/** The most recent Sunday on or before `now`, at midnight in India time. */
export function weekEnd(now: Date): Date {
  const ist = new Date(now.getTime() + 5.5 * 3600_000);
  const dow = (ist.getUTCDay() + 6) % 7; // Mon 0 … Sun 6
  const back = dow === 6 ? 0 : dow + 1;
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() - back));
}

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-IN", { ...o, timeZone: "UTC" });
const short = fmt({ month: "short" });
const long = fmt({ month: "long", year: "numeric" });

/** The last 12 calendar months up to this week's Sunday; the latest month is "so far". */
export function yearly(now = new Date()): Month[] {
  const end = weekEnd(now);
  const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - 11, 1));
  const days: Day[] = [];
  for (let t = end.getTime(), i = 0; t >= start.getTime(); t -= DAY, i++) {
    const k = Math.floor(i / 7);
    const dayIdx = 6 - (i % 7);
    days.push({ date: new Date(t), amount: weekDays(k)[dayIdx]! });
  }
  days.reverse();
  const months = new Map<string, Month>();
  for (const d of days) {
    const key = `${d.date.getUTCFullYear()}-${d.date.getUTCMonth()}`;
    let m = months.get(key);
    if (!m) {
      m = { key, label: short.format(d.date), long: long.format(d.date), partial: false, total: 0, days: [] };
      months.set(key, m);
    }
    m.days.push(d);
    m.total += d.amount;
  }
  const list = [...months.values()];
  const last = list[list.length - 1]!;
  const lastDate = last.days[last.days.length - 1]!.date;
  last.partial = new Date(lastDate.getTime() + DAY).getUTCMonth() === lastDate.getUTCMonth();
  return list;
}

import { business, earnings, weekTotal } from "@/lib/mock/emberOak";
import { ads, campaigns, customers, orderTotal, orders, rating, reviews } from "@/lib/mock/growth";
import { channels, expenses, invoices, salesTrend } from "@/lib/mock/operations";

/**
 * Report downloads, built in the browser from the same seed data the screens show:
 * Excel-ready CSV files for each table, and the weekly report as a real PDF.
 */

type Row = Record<string, string | number | boolean | undefined>;
export type Table = { id: string; title: string; file: string; rows: () => Row[] };

const WEEK = "14–20 Dec 2026";
const slug = "ember-oak";

export const tables: Table[] = [
  {
    id: "sales",
    title: "Sales by channel",
    file: `${slug}-sales-by-channel.csv`,
    rows: () => [...channels.map((c) => ({ Channel: c.label, "Sales (₹)": c.value })), { Channel: "Total", "Sales (₹)": salesTrend[salesTrend.length - 1] }],
  },
  {
    id: "earnings",
    title: "Revenue from Krasis One",
    file: `${slug}-krasis-one-revenue.csv`,
    rows: () => [
      ...earnings.daily.map((d) => ({ Day: d.day, Source: "All", "Amount (₹)": d.amount, Kind: "" })),
      ...earnings.breakdown.map((b) => ({ Day: "Week", Source: b.label, "Amount (₹)": b.amount, Kind: b.kind })),
      { Day: "Week", Source: "Total", "Amount (₹)": weekTotal, Kind: "" },
    ],
  },
  {
    id: "orders",
    title: "Today's orders",
    file: `${slug}-orders.csv`,
    rows: () => orders.map((o) => ({ Order: `#${o.number}`, Customer: o.customer, Channel: o.channel, Type: o.kind, Placed: o.placed, Status: o.status, Items: o.items.map((i) => `${i.qty}× ${i.name}`).join("; "), "Total (₹)": orderTotal(o) })),
  },
  {
    id: "customers",
    title: "Customers",
    file: `${slug}-customers.csv`,
    rows: () => customers.map((c) => ({ Name: c.name, Phone: c.phone, Visits: c.visits, "Lifetime value (₹)": c.ltv, "Last visit (days ago)": c.lastDays, Segment: c.segment, Language: c.lang, "WhatsApp offers": c.optedIn ? "Yes" : "No", Favourite: c.favourite })),
  },
  {
    id: "campaigns",
    title: "Campaigns",
    file: `${slug}-campaigns.csv`,
    rows: () => campaigns.map((c) => ({ Campaign: c.name, Offer: c.offer, Channel: c.channel, Audience: c.audience, When: c.when, Status: c.status, Sent: c.sent ?? "", Read: c.read ?? "", Visits: c.visits ?? "", "Revenue (₹)": c.revenue ?? "", "Cost (₹)": c.cost })),
  },
  {
    id: "ads",
    title: "Ads",
    file: `${slug}-ads.csv`,
    rows: () => ads.map((a) => ({ Ad: a.name, Where: a.where, "Radius (km)": a.radiusKm, "Per day (₹)": a.perDay, Days: a.days, "Spent (₹)": a.spent, Status: a.status, Reach: a.reach ?? "", Chats: a.chats ?? "", Bookings: a.bookings ?? "", "Revenue (₹)": a.revenue ?? "" })),
  },
  {
    id: "reviews",
    title: "Reviews",
    file: `${slug}-reviews.csv`,
    rows: () => reviews.map((r) => ({ Author: r.author, Stars: r.stars, Source: r.source, "Days ago": r.daysAgo, Review: r.text, Status: r.status, Reply: r.reply ?? "" })),
  },
  {
    id: "invoices",
    title: "Invoices",
    file: `${slug}-invoices.csv`,
    rows: () => invoices.map((i) => ({ Invoice: i.number, Client: i.client, "Amount (₹)": i.amount, Status: i.status, "Issued (days ago)": i.issuedDaysAgo, "Due in (days)": i.dueInDays, Reminders: i.reminders })),
  },
  {
    id: "expenses",
    title: "Expenses",
    file: `${slug}-expenses.csv`,
    rows: () => expenses.map((e) => ({ Vendor: e.vendor, Category: e.category, "Amount (₹)": e.amount, "GST (₹)": e.gst, "Days ago": -e.dayOffset, Status: e.status, "From a photo": e.fromPhoto ? "Yes" : "No" })),
  },
];

const cell = (v: Row[string]) => {
  const s = v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(rows: Row[]): string {
  if (!rows.length) return "";
  const head = Object.keys(rows[0]!);
  return [head.map(cell).join(","), ...rows.map((r) => head.map((h) => cell(r[h])).join(","))].join("\r\n");
}

function save(blob: Blob, file: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** UTF-8 with a byte-order mark, so Excel shows ₹ and Devanagari correctly. */
export function downloadCsv(t: Table) {
  save(new Blob(["\uFEFF" + toCsv(t.rows())], { type: "text/csv;charset=utf-8" }), t.file);
}

/** Every table in one go. */
export function downloadAllCsv() {
  tables.forEach((t, i) => setTimeout(() => downloadCsv(t), i * 250));
}

/* ───────────── Weekly PDF ───────────── */

// The PDF's built-in fonts have no ₹ sign, so the PDF writes "Rs." with Indian grouping.
const rs = (n: number) => `Rs. ${Math.round(n).toLocaleString("en-IN")}`;

export const weeklyPdfName = `${slug}-weekly-report-14-dec.pdf`;

export async function downloadWeeklyPdf(extra = 0) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const M = 48;
  const ink: [number, number, number] = [28, 24, 26];
  const soft: [number, number, number] = [110, 104, 106];
  const accent: [number, number, number] = [242, 104, 60];
  let y = M;

  const text = (s: string, x: number, size: number, color = ink, style: "normal" | "bold" | "italic" = "normal", align: "left" | "right" = "left") => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    doc.setTextColor(...color);
    doc.text(s, x, y, { align });
  };
  const rule = () => {
    doc.setDrawColor(225, 220, 214);
    doc.setLineWidth(0.6);
    doc.line(M, y, W - M, y);
  };

  // Header
  doc.setFillColor(...accent);
  doc.rect(0, 0, W, 6, "F");
  y = M + 4;
  text("KRASIS ONE · WEEKLY REPORT", M, 9, soft, "bold");
  text(WEEK, W - M, 9, soft, "normal", "right");
  y += 26;
  text(business.name, M, 24, ink, "bold");
  y += 18;
  text(`${business.area} · prepared for ${business.owner}`, M, 11, soft);
  y += 22;
  rule();

  // Headline numbers
  const fromK1 = weekTotal + extra;
  const sales = salesTrend[salesTrend.length - 1]! + extra;
  const best = [...earnings.daily].sort((a, b) => b.amount - a.amount)[0]!;
  const stats = [
    ["Brought in by Krasis One", rs(fromK1), `${Math.round(((fromK1 - earnings.lastWeek) / earnings.lastWeek) * 100)}% vs last week`],
    ["Total sales", rs(sales), `${Math.round((fromK1 / sales) * 100)}% through Krasis One`],
    ["Measured", rs(earnings.measured + extra), `${rs(earnings.estimated)} more estimated`],
    ["Best day", best.day === "Sun" ? "Sunday" : best.day, rs(best.amount)],
  ];
  y += 26;
  const colW = (W - 2 * M) / 4;
  stats.forEach(([l, v, h], i) => {
    const x = M + i * colW;
    const y0 = y;
    text(l!.toUpperCase(), x, 7.5, soft, "bold");
    y += 18;
    text(v!, x, 15, i === 0 ? accent : ink, "bold");
    y += 14;
    text(h!, x, 8.5, soft);
    y = y0;
  });
  y += 50;
  rule();

  // Bar chart: by day
  y += 24;
  text("Revenue Krasis One brought in, by day", M, 11, ink, "bold");
  y += 16;
  const chartH = 110;
  const max = Math.max(...earnings.daily.map((d) => d.amount));
  const barGap = 14;
  const barW = (W - 2 * M - barGap * 6) / 7;
  earnings.daily.forEach((d, i) => {
    const h = (d.amount / max) * (chartH - 24);
    const x = M + i * (barW + barGap);
    doc.setFillColor(...(d.day === best.day ? accent : ([214, 205, 196] as [number, number, number])));
    doc.roundedRect(x, y + chartH - 14 - h, barW, h, 3, 3, "F");
    doc.setFontSize(8);
    doc.setTextColor(...soft);
    doc.setFont("helvetica", "normal");
    doc.text(d.day, x + barW / 2, y + chartH, { align: "center" });
    doc.text(`${Math.round(d.amount / 100) / 10}k`, x + barW / 2, y + chartH - 18 - h, { align: "center" });
  });
  y += chartH + 24;
  rule();

  // Where it came from
  y += 24;
  text("Where it came from", M, 11, ink, "bold");
  y += 8;
  for (const b of earnings.breakdown) {
    y += 18;
    text(b.label + (b.kind === "estimated" ? "  (estimated)" : ""), M, 10, ink);
    text(rs(b.amount), W - M, 10, ink, "bold", "right");
  }
  y += 10;
  rule();
  y += 16;
  text("Total", M, 10, ink, "bold");
  text(rs(weekTotal), W - M, 10, accent, "bold", "right");
  y += 14;
  rule();

  // The week in one minute
  y += 24;
  text("The week in one minute", M, 11, ink, "bold");
  const notes = [
    `Sunday brunch was the big win: 88 visits and ${rs(38400)} from one WhatsApp message to 806 people.`,
    `Win-back brought 41 regulars back after a month away — ${rs(21800)}.`,
    "Saturday was busy and service slowed; one 3-star review said so. A second weekend barista would fix it.",
    "Next: Christmas cake pre-orders go out Monday; New Year's Eve still needs your OK.",
    `Google rating ${rating.google} from ${rating.count} reviews · Zomato ${rating.zomato}.`,
  ];
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  for (const n of notes) {
    const lines = doc.splitTextToSize(n, W - 2 * M - 14) as string[];
    y += 18;
    doc.setFillColor(...accent);
    doc.circle(M + 2.5, y - 3.2, 2, "F");
    doc.setTextColor(...ink);
    doc.text(lines, M + 14, y);
    y += (lines.length - 1) * 13;
  }

  // Footer
  const H = doc.internal.pageSize.getHeight();
  y = H - 30;
  text("Measured = paid orders and bookings we can trace to a message, ad or reply. Estimated = repeat visits after review replies.", M, 7.5, soft);
  y = H - 18;
  text("Krasis One · your whole growth team, in one chat", M, 7.5, soft, "italic");

  doc.save(weeklyPdfName);
}

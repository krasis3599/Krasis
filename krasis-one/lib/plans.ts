/**
 * Plans and permissions, shared by the server, the app and the admin panel.
 *
 * Features are what Krasis switches on for a brand (some may cost more). Areas are the parts
 * of the app an owner can open up to each staff member. The server and the database enforce
 * both; the app only mirrors them.
 */
export const FEATURES = ["email", "whatsapp", "automations", "mailboxes", "team", "earnings"] as const;
export type Feature = (typeof FEATURES)[number];

export const featureInfo: Record<Feature, { label: string; detail: string }> = {
  email: { label: "Email", detail: "Built-in Krasis One email address, send and receive" },
  whatsapp: { label: "WhatsApp", detail: "Brand's WhatsApp Business number, connected by Krasis" },
  automations: { label: "Automations", detail: "Messages that send themselves, with approvals" },
  mailboxes: { label: "Linked mailboxes", detail: "Send and receive from Gmail, Outlook, Titan and others" },
  team: { label: "Staff accounts", detail: "Owner invites staff and controls their access" },
  earnings: { label: "Earnings", detail: "Orders and payments from their website, Shopify, Razorpay and order emails" },
};

export const PRESETS: { id: string; label: string; features: Feature[] }[] = [
  { id: "starter", label: "Starter", features: ["email"] },
  { id: "pro", label: "Pro", features: ["email", "whatsapp", "automations", "earnings"] },
  { id: "full", label: "Full", features: [...FEATURES] },
];

export const AREAS = ["inbox", "customers", "automations", "settings"] as const;
export type Area = (typeof AREAS)[number];
export type Level = "none" | "view" | "edit";
export type Access = Partial<Record<Area, Level>>;

export const areaInfo: Record<Area, { label: string; detail: string; needs?: Feature }> = {
  inbox: { label: "Inbox", detail: "Read and reply to customers" },
  customers: { label: "Customers", detail: "Customer list and their permissions" },
  automations: { label: "Automations & approvals", detail: "Set up automations, approve messages", needs: "automations" },
  settings: { label: "Settings", detail: "See channels and brand settings (owners change them)" },
};

/** What a new staff member gets unless the owner chooses otherwise. */
export const DEFAULT_STAFF_ACCESS: Access = { inbox: "edit", customers: "view", automations: "none", settings: "none" };

/** The most devices a brand owner can be signed in on at once. Staff have no limit. */
export const OWNER_DEVICE_LIMIT = 9;

/** Terms and privacy versions in force (must match legal_versions in the database). */
export const LEGAL_VERSION = "2026-12-21";

const rank: Record<Level, number> = { none: 0, view: 1, edit: 2 };

export type Role = "owner" | "staff";

/** The level a member has for an area, given the brand's features. */
export function levelFor(role: Role, access: Access, features: readonly string[], area: Area): Level {
  const needs = areaInfo[area].needs;
  if (needs && !features.includes(needs)) return "none";
  if (role === "owner") return "edit";
  return access[area] ?? "none";
}

export const atLeast = (have: Level, need: Level) => rank[have] >= rank[need];

/** Keep only valid areas and levels, and drop areas the plan doesn't include. */
export function cleanAccess(raw: unknown, features: readonly string[]): Access {
  const out: Access = {};
  if (!raw || typeof raw !== "object") return out;
  for (const a of AREAS) {
    const v = (raw as Record<string, unknown>)[a];
    if (v !== "none" && v !== "view" && v !== "edit") continue;
    const needs = areaInfo[a].needs;
    out[a] = needs && !features.includes(needs) ? "none" : v;
  }
  return out;
}

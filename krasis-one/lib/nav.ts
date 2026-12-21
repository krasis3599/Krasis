import {
  BadgeCheck,
  BarChart3,
  Boxes,
  Briefcase,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  Coins,
  DatabaseZap,
  FileSignature,
  Globe,
  Home,
  Image as ImageIcon,
  Inbox,
  LifeBuoy,
  Megaphone,
  MessageCircle,
  PhoneCall,
  PieChart,
  Receipt,
  Repeat,
  Settings,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Target,
  Timer,
  TrendingUp,
  Truck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { features } from "@/lib/features";

export type Group = "business" | "work" | "money" | "growth" | "operations" | "settings";

export type Section = {
  id: string;
  label: string;
  icon: LucideIcon;
  group: Group;
  /** Built and interactive in this phase. Others open a placeholder. */
  ready?: boolean;
  blurb: string;
};

const allSections: Section[] = [
  { id: "home", label: "Home", icon: Home, group: "business", ready: true, blurb: "What your team did and earned" },
  { id: "chat", label: "Krasis One", icon: MessageCircle, group: "business", ready: true, blurb: "Your manager conversation" },
  { id: "approvals", label: "Approvals", icon: CheckCircle2, group: "business", ready: true, blurb: "Anything that spends money or messages customers" },
  { id: "inbox", label: "Inbox", icon: Inbox, group: "business", ready: true, blurb: "Customer conversations" },
  { id: "calls", label: "Calls", icon: PhoneCall, group: "business", ready: true, blurb: "Every call answered, summarised and logged" },
  { id: "bookings", label: "Bookings", icon: CalendarDays, group: "business", ready: true, blurb: "Tables, today and this week" },
  { id: "calendar", label: "Calendar", icon: CalendarRange, group: "business", ready: true, blurb: "Events, catering, staff and deliveries in one week" },
  { id: "orders", label: "Orders", icon: ShoppingBag, group: "business", blurb: "New → Preparing → Ready → Done" },
  { id: "customers", label: "Customers", icon: Users, group: "business", blurb: "Regulars, segments and timelines" },

  { id: "opportunities", label: "Opportunities", icon: TrendingUp, group: "work", ready: true, blurb: "Leads your team found, and where each one stands" },
  { id: "quotes", label: "Quotes", icon: FileSignature, group: "work", ready: true, blurb: "Catering and event quotes, sent and signed" },
  { id: "jobs", label: "Jobs", icon: Briefcase, group: "work", ready: true, blurb: "Catering, events and bulk orders, start to finish" },
  { id: "dispatch", label: "Dispatch", icon: Truck, group: "work", ready: true, blurb: "Who is delivering what, right now" },
  { id: "time", label: "Time tracking", icon: Timer, group: "work", ready: true, blurb: "Shifts and hours for your team" },

  { id: "revenue", label: "Revenue", icon: Coins, group: "money", ready: true, blurb: "Everything coming in, by channel" },
  { id: "invoices", label: "Invoices", icon: Receipt, group: "money", ready: true, blurb: "GST invoices, sent, paid and overdue" },
  { id: "expenses", label: "Expenses", icon: Wallet, group: "money", ready: true, blurb: "Bills and supplies, read from photos" },
  { id: "profit", label: "Job profit", icon: PieChart, group: "money", ready: true, blurb: "What each job really made" },

  { id: "campaigns", label: "Campaigns", icon: Megaphone, group: "growth", blurb: "Offers and messages with results" },
  { id: "creatives", label: "Creatives", icon: ImageIcon, group: "growth", blurb: "Posts and stories in your brand" },
  { id: "ads", label: "Ads", icon: Target, group: "growth", blurb: "Small budgets, hard caps" },
  { id: "reviews", label: "Reviews", icon: Star, group: "growth", blurb: "Replies drafted, low stars wait for you" },
  { id: "website", label: "Website", icon: Globe, group: "growth", blurb: "Edit by chatting, publish in one tap" },
  { id: "reports", label: "Reports", icon: BarChart3, group: "growth", blurb: "Measured vs estimated, every week" },
  { id: "automations", label: "Automations", icon: Repeat, group: "growth", blurb: "Win-back, birthdays, thank-yous" },

  { id: "stock", label: "Vans & stock", icon: Boxes, group: "operations", ready: true, blurb: "What you have, what's running low, what's on the van" },
  { id: "compliance", label: "Compliance", icon: BadgeCheck, group: "operations", ready: true, blurb: "Licences, certificates and filings, before they're due" },
  { id: "portal", label: "Customer portal", icon: Store, group: "operations", ready: true, blurb: "What your customers see and can do themselves" },
  { id: "clean", label: "Clean data", icon: DatabaseZap, group: "operations", ready: true, blurb: "Duplicates, typos and gaps, fixed with your OK" },

  { id: "capabilities", label: "Everything it does", icon: Sparkles, group: "settings", ready: true, blurb: "Every job Krasis One can take off your plate" },
  { id: "settings", label: "Settings", icon: Settings, group: "settings", blurb: "Business setup, hours, brand, limits, light or dark mode" },
  { id: "help", label: "Help & support", icon: LifeBuoy, group: "settings", ready: true, blurb: "Answers, guides and a real person" },
];

/** Parked features (see lib/features.ts) are left out of the app entirely. */
export const sections: Section[] = allSections.filter((s) => features.ads || s.id !== "ads");

export const groups: Group[] = ["business", "work", "money", "growth", "operations", "settings"];
export const groupLabel: Record<Group, string> = { business: "Business", work: "Work", money: "Money", growth: "Growth", operations: "Operations", settings: "Workspace" };
export const sectionById = (id: string) => sections.find((s) => s.id === id);

"use client";

import type { ComponentType } from "react";
import { SectionPlaceholder } from "@/components/app/SectionPlaceholder";
import { ExpensesScreen, InvoicesScreen, ProfitScreen, RevenueScreen } from "@/components/app/sections/MoneyScreens";
import { CallsScreen, DispatchScreen, JobsScreen, OpportunitiesScreen, QuotesScreen, TimeScreen } from "@/components/app/sections/WorkScreens";
import { CleanScreen, ComplianceScreen, PortalScreen, StockScreen } from "@/components/app/sections/OpsScreens";
import { CalendarScreen, CapabilitiesScreen, HelpScreen } from "@/components/app/sections/MiscScreens";
import { CustomersScreen, OrdersScreen } from "@/components/app/sections/CommerceScreens";
import { AdsScreen, AutomationsScreen, CampaignsScreen, CreativesScreen, ReportsScreen, ReviewsScreen, WebsiteScreen } from "@/components/app/sections/GrowthScreens";
import { features } from "@/lib/features";
import { SettingsScreen } from "@/components/app/sections/SettingsScreen";

const screens: Record<string, ComponentType> = {
  orders: OrdersScreen,
  customers: CustomersScreen,
  campaigns: CampaignsScreen,
  creatives: CreativesScreen,
  ...(features.ads ? { ads: AdsScreen } : {}),
  reviews: ReviewsScreen,
  website: WebsiteScreen,
  reports: ReportsScreen,
  automations: AutomationsScreen,
  calls: CallsScreen,
  calendar: CalendarScreen,
  opportunities: OpportunitiesScreen,
  quotes: QuotesScreen,
  jobs: JobsScreen,
  dispatch: DispatchScreen,
  time: TimeScreen,
  revenue: RevenueScreen,
  invoices: InvoicesScreen,
  expenses: ExpensesScreen,
  profit: ProfitScreen,
  stock: StockScreen,
  compliance: ComplianceScreen,
  portal: PortalScreen,
  clean: CleanScreen,
  capabilities: CapabilitiesScreen,
  help: HelpScreen,
  settings: SettingsScreen,
};

export function SectionScreen({ id }: { id: string }) {
  const S = screens[id];
  return S ? <S /> : <SectionPlaceholder id={id} />;
}

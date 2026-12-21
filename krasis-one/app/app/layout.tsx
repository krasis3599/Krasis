import { AppShell } from "@/components/app/AppShell";
import { AccountApp } from "@/components/account/AccountApp";
import { demoEdition } from "@/lib/edition";

/** The demo builds show the walkthrough; the real app signs in and shows the brand's own live data. */
export default function AppLayout({ children }: LayoutProps<"/app">) {
  return demoEdition ? <AppShell>{children}</AppShell> : <AccountApp />;
}

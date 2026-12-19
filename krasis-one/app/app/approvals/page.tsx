import type { Metadata } from "next";
import { ApprovalsScreen } from "@/components/app/ApprovalsScreen";

export const metadata: Metadata = { title: "Approvals" };

export default function Page() {
  return <ApprovalsScreen />;
}

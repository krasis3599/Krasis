import type { Metadata } from "next";
import { Suspense } from "react";
import { InboxScreen } from "@/components/app/InboxScreen";

export const metadata: Metadata = { title: "Inbox" };

export default function Page() {
  return (
    <Suspense>
      <InboxScreen />
    </Suspense>
  );
}

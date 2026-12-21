import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminApp } from "@/components/admin/AdminApp";
import { demoEdition } from "@/lib/edition";

export const metadata: Metadata = { title: "Krasis admin", robots: { index: false, follow: false } };

/** The Krasis admin panel. Never part of a demo build, never linked from the app. */
export default function AdminPage() {
  if (demoEdition) notFound();
  return <AdminApp />;
}

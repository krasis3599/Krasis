import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { sections, sectionById } from "@/lib/nav";
import { SectionScreen } from "@/components/app/SectionScreen";

const dedicated = new Set(["home", "chat", "approvals", "inbox", "bookings"]);

export function generateStaticParams() {
  return sections.filter((s) => !dedicated.has(s.id)).map((s) => ({ section: s.id }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: PageProps<"/app/[section]">): Promise<Metadata> {
  const { section } = await params;
  return { title: sectionById(section)?.label ?? "Krasis One" };
}

export default async function Page({ params }: PageProps<"/app/[section]">) {
  const { section } = await params;
  if (!sectionById(section)) notFound();
  return <SectionScreen id={section} />;
}

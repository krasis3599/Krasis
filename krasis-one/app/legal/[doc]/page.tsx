import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Logo } from "@/components/brand/Logo";
import { LegalArticle, otherDoc } from "@/components/legal/LegalArticle";
import { legalDocs } from "@/lib/legal/docs";

type Params = { doc: string };

export function generateStaticParams(): Params[] {
  return [{ doc: "terms" }, { doc: "privacy" }];
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { doc } = await params;
  const d = legalDocs[doc as keyof typeof legalDocs];
  return { title: d ? `${d.title} · Krasis One` : "Krasis One" };
}

/** Public, stable addresses for the terms and privacy policy (Google and Meta reviews link here). */
export default async function LegalPage({ params }: { params: Promise<Params> }) {
  const { doc } = await params;
  const d = legalDocs[doc as keyof typeof legalDocs];
  if (!d) notFound();
  const other = otherDoc(d.slug);
  return (
    <div className="k1-scroll fixed inset-0 overflow-y-auto">
      <main className="mx-auto max-w-[720px] px-5 pt-[max(24px,env(safe-area-inset-top))] pb-20">
        <Link href="/" aria-label="Krasis One">
          <Logo className="h-8" />
        </Link>
        <div className="k1-surface mt-8 p-6 sm:p-9">
          <LegalArticle doc={d} />
        </div>
        <p className="mt-6 text-center text-12 text-ink-3">
          Also read the{" "}
          <Link className="text-accent-text hover:underline" href={`/legal/${other.slug}`}>
            {other.title}
          </Link>
          .
        </p>
      </main>
    </div>
  );
}

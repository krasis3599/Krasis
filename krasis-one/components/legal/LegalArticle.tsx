import { legalDocs, type LegalDoc } from "@/lib/legal/docs";

/** One legal document, readable on its own page and inside the sign-in sheet. */
export function LegalArticle({ doc, compact }: { doc: LegalDoc; compact?: boolean }) {
  return (
    <article className="text-13 leading-relaxed text-ink-2">
      {!compact && (
        <header className="mb-6">
          <p className="k1-label">Krasis One</p>
          <h1 className="k1-serif mt-2 text-[40px] leading-none text-ink">{doc.title}</h1>
          <p className="mt-3 text-12 text-ink-3">Version {doc.version}</p>
        </header>
      )}
      <p className="rounded-[12px] bg-warning-tint px-3.5 py-2.5 text-12 text-warning">Draft for legal review. Not yet final.</p>
      <p className="mt-4 text-14 text-ink">{doc.summary}</p>
      {doc.sections.map((s) => (
        <section key={s.h} className="mt-6">
          <h2 className="text-14 font-semibold text-ink">{s.h}</h2>
          {s.p.map((t, i) => (
            <p key={i} className="mt-2">
              {t}
            </p>
          ))}
        </section>
      ))}
    </article>
  );
}

export function otherDoc(slug: LegalDoc["slug"]) {
  return slug === "terms" ? legalDocs.privacy : legalDocs.terms;
}

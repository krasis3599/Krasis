/**
 * Which business this build is for. The default build is the Ember & Oak café demo;
 * `NEXT_PUBLIC_TENANT=krasis` builds the Krasis studio edition (a web design and
 * development studio). The studio's own data lives in `lib/tenants/krasis/` and is
 * swapped in for `lib/mock/*` at build time (see next.config.ts).
 */
export const TENANT: "ember" | "krasis" = process.env.NEXT_PUBLIC_TENANT === "krasis" ? "krasis" : "ember";
export const studio = TENANT === "krasis";

/** The café wording, or the studio's. */
export function pick<T>(cafe: T, krasis: T): T {
  return studio ? krasis : cafe;
}

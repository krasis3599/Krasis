import type { NextConfig } from "next";

// Fully client-side prototype: no server data, so Cache Components is off
// (see docs/DECISIONS.md). Every route prerenders to static HTML.
// `pnpm build` is the hosted app: screens and the server routes on one origin (Vercel
// project krasis-one-agent). `pnpm build:pages` still exports a static copy if ever needed.
const pages = process.env.PAGES === "1";
const basePath = pages ? (process.env.PAGES_BASE ?? "/krasis-one") : "";
// `NEXT_PUBLIC_TENANT=krasis` builds the Krasis studio edition: the studio's data
// replaces the café demo's, module for module (see lib/tenant.ts).
const studio = process.env.NEXT_PUBLIC_TENANT === "krasis";
const tenantAlias: Record<string, string> = studio
  ? {
      "@/lib/mock/emberOak": "./lib/tenants/krasis/emberOak.ts",
      "@/lib/mock/growth": "./lib/tenants/krasis/growth.ts",
      "@/lib/mock/operations": "./lib/tenants/krasis/operations.ts",
    }
  : {};

const nextConfig: NextConfig = {
  ...(pages ? { output: "export" as const, basePath, trailingSlash: true } : {}),
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  // Server routes are named `route.api.ts`; the static Pages export leaves them out.
  pageExtensions: pages ? ["tsx", "ts"] : ["tsx", "ts", "api.ts"],
  reactStrictMode: true,
  ...(pages
    ? {}
    : {
        async headers() {
          return [
            {
              source: "/:path*",
              headers: [
                { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
                { key: "X-Content-Type-Options", value: "nosniff" },
                { key: "X-Frame-Options", value: "DENY" },
                { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
              ],
            },
          ];
        },
      }),
  poweredByHeader: false,
  images: pages ? { unoptimized: true } : { formats: ["image/avif", "image/webp"] },
  turbopack: {
    resolveAlias: tenantAlias,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

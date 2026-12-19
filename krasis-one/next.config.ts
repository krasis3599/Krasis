import type { NextConfig } from "next";

// Fully client-side prototype: no server data, so Cache Components is off
// (see docs/DECISIONS.md). Every route prerenders to static HTML.
// `pnpm build:pages` exports static files for GitHub Pages at <user>.github.io/krasis-one.
const pages = process.env.PAGES === "1";
const basePath = pages ? (process.env.PAGES_BASE ?? "/krasis-one") : "";

const nextConfig: NextConfig = {
  ...(pages ? { output: "export" as const, basePath, trailingSlash: true } : {}),
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  // Server routes are named `route.api.ts`; the static Pages export leaves them out.
  pageExtensions: pages ? ["tsx", "ts"] : ["tsx", "ts", "api.ts"],
  reactStrictMode: true,
  poweredByHeader: false,
  images: pages ? { unoptimized: true } : { formats: ["image/avif", "image/webp"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

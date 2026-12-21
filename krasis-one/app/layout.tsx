import { BASE } from "@/lib/base";
import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/noto-sans-devanagari";
import "./globals.css";
import { GlassRuntime } from "@/components/glass/GlassRuntime";
import { Wallpaper } from "@/components/os/Wallpaper";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = {
  metadataBase: new URL("https://krasisone.vercel.app"),
  title: { default: "Krasis One — Your whole growth team, in one chat.", template: "%s · Krasis One" },
  description:
    "An AI growth team for small businesses. Builds your website, answers customers 24/7, runs offers and tells you every week what it earned you.",
  applicationName: "Krasis One",
  appleWebApp: { capable: true, title: "Krasis One", statusBarStyle: "black-translucent" },
  icons: { icon: [{ url: `${BASE}/icon.svg`, type: "image/svg+xml" }, { url: `${BASE}/favicon.png`, sizes: "64x64" }], apple: `${BASE}/apple-icon.png` },
  openGraph: { images: [`${BASE}/og.png`], siteName: "Krasis One" },
};

export const viewport: Viewport = {
  themeColor: "#0A0A0B",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Before paint, so the installed app's layout doesn't jump. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `if(matchMedia("(display-mode: standalone)").matches||navigator.standalone===true)document.documentElement.setAttribute("data-standalone","");try{if(JSON.parse(localStorage.getItem("k1-prefs")||"{}").state.theme==="light")document.documentElement.setAttribute("data-theme","light")}catch(e){}`,
          }}
        />
      </head>
      <body>
        <Wallpaper />
        <GlassRuntime />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

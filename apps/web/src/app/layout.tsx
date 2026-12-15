import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import "@fontsource-variable/inter";
import "@fontsource/hind-siliguri/400.css";
import "@fontsource/hind-siliguri/500.css";
import "@fontsource/hind-siliguri/600.css";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { DataStatus, LangSync } from "@/components/site/providers";
import { StoreProvider } from "@/lib/store";
import { loadInitialState } from "@/lib/initial-state";
import { chrome } from "@/lib/cms";
import { themeCss } from "@/lib/theme";
import { ChromeProvider } from "@/components/cms/l";

/** Site-wide defaults come from Admin Panel → Settings → Website (name, SEO defaults, staging no-index switch). */
export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await chrome();
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://ysb.example"),
    title: { default: `${s.siteName} — ${s.tagline.replace(/\.$/, "")}`, template: s.seoTitleTemplate.includes("%s") ? s.seoTitleTemplate : `%s · ${s.siteName}` },
    description: s.seoDescription,
    openGraph: { type: "website", siteName: s.siteName, locale: "en_BD", images: ["/og-image.png"] },
    icons: { icon: [{ url: "/favicon.ico", sizes: "48x48" }, { url: "/icon.svg", type: "image/svg+xml" }], apple: "/apple-touch-icon.png" },
    manifest: "/site.webmanifest",
    ...(s.blockIndexing ? { robots: { index: false, follow: false } } : {}),
  };
}

export const viewport: Viewport = { themeColor: "#062E22", width: "device-width", initialScale: 1 };

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [initial, site, h] = await Promise.all([loadInitialState(), chrome(), headers()]);
  const css = themeCss(site.settings);
  return (
    <html lang={initial.lang}>
      <head>{css ? <style nonce={h.get("x-nonce") ?? undefined} dangerouslySetInnerHTML={{ __html: css }} /> : null}</head>
      <body className="min-h-screen">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:shadow">
          Skip to content
        </a>
        <StoreProvider initial={initial}>
          <ChromeProvider chrome={site}>
            <LangSync />
            <DataStatus />
            {children}
            <Toaster />
          </ChromeProvider>
        </StoreProvider>
      </body>
    </html>
  );
}

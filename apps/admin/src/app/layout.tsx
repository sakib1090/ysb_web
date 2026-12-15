import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource/hind-siliguri/400.css";
import "@fontsource/hind-siliguri/500.css";
import "./globals.css";
import { Toaster } from "@ysb/ui/toaster";

export const metadata: Metadata = {
  title: { default: "YSB Admin", template: "%s · YSB Admin" },
  robots: { index: false, follow: false, nocache: true },
  icons: { icon: [{ url: "/favicon.ico", sizes: "48x48" }, { url: "/icon.svg", type: "image/svg+xml" }], apple: "/apple-touch-icon.png" },
};
export const viewport: Viewport = { themeColor: "#14532d" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        {children}
        <Toaster />
      </body>
    </html>
  );
}

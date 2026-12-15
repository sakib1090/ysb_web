import type { MetadataRoute } from "next";
import { chrome } from "@/lib/cms";

/** Admin Panel → Settings → Website → "Hide from search engines" blocks everything (use on staging). */
export const dynamic = "force-dynamic";
export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://ysb.example").replace(/\/$/, "");
  const { settings } = await chrome();
  if (settings.blockIndexing) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/dashboard/", "/admin/", "/login/", "/register/", "/onboarding/", "/preview/"] }], sitemap: `${base}/sitemap.xml` };
}

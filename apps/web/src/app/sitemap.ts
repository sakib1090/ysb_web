import type { MetadataRoute } from "next";
import { getCatalog } from "@ysb/core/services/catalog";
import { sitemapEntries } from "@ysb/core/services/content";
import { chrome } from "@/lib/cms";

export const dynamic = "force-dynamic";
const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://ysb.example").replace(/\/$/, "");
/** Public pages only — dashboards and admin are excluded (and set to noindex). Built from public MongoDB records. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if ((await chrome()).settings.blockIndexing) return [];
  const staticPaths = ["", "/about", "/founders", "/startups", "/mentors", "/campus", "/programs", "/events", "/awards", "/opportunities", "/learn", "/stories", "/news", "/contact", "/trust"];
  const pages: MetadataRoute.Sitemap = staticPaths.map((p) => ({ url: `${base}${p}/` }));
  pages[0].url = `${base}/`;
  try {
    const c = await getCatalog("public");
    pages.push(
      ...c.founders.map((f) => ({ url: `${base}/founders/${f.slug}/` })),
      ...c.businesses.map((b) => ({ url: `${base}/startups/${b.slug}/` })),
      ...c.events.map((e) => ({ url: `${base}/events/${e.slug}/` })),
      ...c.mentors.map((m) => ({ url: `${base}/mentors/${m.slug}/` })),
      ...c.institutions.map((i) => ({ url: `${base}/campus/${i.slug}/` })),
      ...c.stories.map((s) => ({ url: `${base}/stories/${s.slug}/` })),
      ...c.opportunities.map((o) => ({ url: `${base}/opportunities/${o.slug}/` })),
      ...c.learning.map((l) => ({ url: `${base}/learn/${l.slug}/` })),
    );
  } catch (e) {
    console.error("[sitemap] catalog unavailable", e);
  }
  try {
    // Published CMS pages, articles and policies. Built-in pages are already listed above.
    const seen = new Set(pages.map((p) => p.url));
    for (const e of await sitemapEntries()) {
      const url = `${base}${e.path === "/" ? "/" : e.path}`;
      if (!seen.has(url) && !seen.has(url.replace(/\/$/, ""))) pages.push({ url, lastModified: e.lastModified }), seen.add(url);
    }
  } catch (e) {
    console.error("[sitemap] CMS unavailable", e);
  }
  return pages;
}

import "server-only";
/**
 * Website content from the CMS (server only). Pages, menus and settings come from MongoDB through
 * @ysb/core/services/content; if a built-in page or the menus are missing (database not migrated yet, or
 * unreachable) the starting content from @ysb/shared is used so the site still renders.
 * The offline single-file build aliases this module to single/shims/cms.ts.
 */
import type { Metadata } from "next";
import { defaultFooter, defaultHeader, defaultPages, defaultProgrammes, WEBSITE_DEFAULTS, type PublicPage, type SiteChrome } from "@ysb/shared";
import { getChrome as loadChrome, getPublicPage, getPublicPageModules, type PageModules } from "@ysb/core/services/content";

export type { PageModules };
export const emptyModules: PageModules = { media: {}, programmes: [], faqs: [], testimonials: [], partners: [], team: [], gallery: {} };
/** Used when the database can't be read: the starting programmes, nothing else. */
export const fallbackModules = (): PageModules => ({ ...emptyModules, programmes: defaultProgrammes().map((p, i) => ({ id: `default-${i}`, ...p })) });

const fallbackChrome = (): SiteChrome => ({ settings: WEBSITE_DEFAULTS, header: defaultHeader(), footer: defaultFooter(), announcement: null });

export async function chrome(): Promise<SiteChrome> {
  try {
    const c = await loadChrome();
    return { ...c, header: c.header.length ? c.header : defaultHeader(), footer: c.footer.length ? c.footer : defaultFooter() };
  } catch {
    return fallbackChrome();
  }
}

function fallbackPage(slug: string): PublicPage | null {
  const d = defaultPages().find((p) => p.slug === slug);
  return d ? { slug, title: d.title, sections: d.sections, seo: d.seo, updatedAt: new Date(0).toISOString() } : null;
}

/** A built-in page (`system`) or a custom page (/p/<slug>) with the module data its sections need. */
export async function cmsPage(slug: string, system = true): Promise<{ page: PublicPage; modules: PageModules } | null> {
  let page: PublicPage | null = null;
  try {
    page = await getPublicPage(slug, system);
  } catch {
    page = null;
  }
  if (!page) {
    if (!system) return null;
    page = fallbackPage(slug);
    if (!page) return null;
  }
  const modules = await getPublicPageModules(page).catch(() => fallbackModules());
  return { page, modules };
}

/** Page metadata from the page's SEO settings and the website-wide defaults. */
export async function cmsMetadata(slug: string, system = true): Promise<Metadata> {
  const [c, data] = await Promise.all([chrome(), cmsPage(slug, system)]);
  if (!data) return {};
  const { page, modules } = data;
  const seo = page.seo ?? {};
  const title = seo.title || (slug === "home" ? undefined : page.title);
  const description = seo.description || c.settings.seoDescription;
  const share = seo.shareImage ? modules.media[seo.shareImage]?.url : undefined;
  return {
    ...(title ? { title } : {}),
    description,
    ...(seo.canonical ? { alternates: { canonical: seo.canonical } } : {}),
    ...(seo.noindex || c.settings.blockIndexing ? { robots: { index: false, follow: false } } : {}),
    openGraph: { title: seo.shareTitle || title || c.settings.siteName, description: seo.shareDescription || description, ...(share ? { images: [share] } : {}) },
  };
}

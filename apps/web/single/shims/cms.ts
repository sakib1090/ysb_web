/** Offline demo build: no database, so pages, menus and settings are the starting content from @ysb/shared. */
import type { Metadata } from "next";
import { defaultFooter, defaultHeader, defaultPages, defaultProgrammes, WEBSITE_DEFAULTS, type PublicPage, type SiteChrome } from "@ysb/shared";
import type { PageModules } from "@ysb/core/services/content";

export type { PageModules };
export const emptyModules: PageModules = { media: {}, programmes: [], faqs: [], testimonials: [], partners: [], team: [], gallery: {} };
export const fallbackModules = (): PageModules => ({ ...emptyModules, programmes: defaultProgrammes().map((p, i) => ({ id: `default-${i}`, ...p })) });

export async function chrome(): Promise<SiteChrome> {
  return { settings: WEBSITE_DEFAULTS, header: defaultHeader(), footer: defaultFooter(), announcement: null };
}
export async function cmsPage(slug: string, system = true): Promise<{ page: PublicPage; modules: PageModules } | null> {
  const d = system ? defaultPages().find((p) => p.slug === slug) : undefined;
  return d ? { page: { slug, title: d.title, sections: d.sections, seo: d.seo, updatedAt: new Date(0).toISOString() }, modules: fallbackModules() } : null;
}
export async function cmsMetadata(slug: string, system = true): Promise<Metadata> {
  const d = await cmsPage(slug, system);
  return d && slug !== "home" ? { title: d.page.seo?.title || d.page.title } : {};
}

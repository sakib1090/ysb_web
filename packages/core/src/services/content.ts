import "server-only";
import { ObjectId } from "mongodb";
import type { Announcement, NavItem, PublicPage, Section, SiteChrome } from "@ysb/shared";
import { cols } from "../db/collections";
import type { NewsDoc, SitePageDoc, StoryDoc } from "../db/types";
import { verifyPreview } from "../cms/preview";
import { contentVersion } from "./platform";
import { getWebsiteSettings, pageDraft, publishDue } from "./cms";
import { mediaUrl } from "./cms-modules";

/**
 * Public reads for the website. Only live content is returned: published pages and articles, published module
 * items, and never drafts, reviewer notes or scheduled changes. Results are cached per process and dropped
 * whenever the shared content version changes (any publish in the Admin Panel bumps it).
 */
type CacheEntry<T> = { version: number; at: number; value: Promise<T> };
const g = globalThis as unknown as { __ysbContent?: Map<string, CacheEntry<unknown>> };
const cache = (g.__ysbContent ??= new Map());
const TTL = Number(process.env.CONTENT_CACHE_MS ?? 60_000);

async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const version = TTL > 0 ? await contentVersion() : Math.random();
  const hit = cache.get(key) as CacheEntry<T> | undefined;
  if (hit && hit.version === version && Date.now() - hit.at < TTL) return hit.value;
  const value = load().catch((e) => {
    cache.delete(key);
    throw e;
  });
  cache.set(key, { version, at: Date.now(), value });
  return value;
}

// Scheduled items go live within a minute even without a job runner: the website checks at most once a minute.
let lastDueCheck = 0;
function maybePublishDue() {
  if (Date.now() - lastDueCheck < 60_000) return;
  lastDueCheck = Date.now();
  void publishDue().catch(() => undefined);
}

export function getChrome(): Promise<SiteChrome> {
  maybePublishDue();
  return cached("chrome", async () => {
    const { navigation, announcements } = await cols();
    const [settings, nav, ann] = await Promise.all([
      getWebsiteSettings(),
      navigation.find({}).toArray(),
      announcements.find({ publish: "Published", $and: [{ $or: [{ startsAt: null }, { startsAt: { $lte: new Date() } }] }, { $or: [{ endsAt: null }, { endsAt: { $gt: new Date() } }] }] }).sort({ updatedAt: -1 }).limit(1).toArray(),
    ]);
    const items = (id: "header" | "footer"): NavItem[] => nav.find((n) => n._id === id)?.items ?? [];
    const a = ann[0];
    const announcement: Announcement | null = a ? { id: a._id.toHexString(), text: a.text, text_bn: a.text_bn || undefined, linkLabel: a.linkLabel || undefined, href: a.href || undefined, tone: a.tone } : null;
    return { settings, header: items("header"), footer: items("footer"), announcement };
  });
}

const isLive = (p: SitePageDoc) => !!p.publishedAt && p.publish === "Published" && !p.archivedAt;

/** Replace reusable-block sections with the block's own section (hidden blocks and missing blocks are dropped). */
async function expandBlocks(sections: Section[]): Promise<Section[]> {
  const ids = sections.filter((s) => s.type === "block" && typeof s.data.blockId === "string").map((s) => new ObjectId(String(s.data.blockId)));
  if (!ids.length) return sections;
  const { blocks } = await cols();
  const map = new Map((await blocks.find({ _id: { $in: ids } }).toArray()).map((b) => [b._id.toHexString(), b.section]));
  return sections.flatMap((s) => {
    if (s.type !== "block") return [s];
    const b = map.get(String(s.data.blockId));
    return b && !s.hidden ? [{ ...b, id: s.id, hidden: false }] : [];
  });
}

function toPublic(p: SitePageDoc, content: { title: string; sections: Section[]; seo: SitePageDoc["seo"] }, sections: Section[]): PublicPage {
  return { slug: p.slug, title: content.title, sections: sections.filter((s) => !s.hidden), seo: content.seo ?? {}, updatedAt: (p.publishedAt ?? p.updatedAt).toISOString() };
}

/** A live page by slug. `system` pages are the built-in routes (home, about…); custom pages live under /p/. */
export function getPublicPage(slug: string, system: boolean): Promise<PublicPage | null> {
  maybePublishDue();
  return cached(`page:${system ? "s" : "c"}:${slug}`, async () => {
    const { sitePages } = await cols();
    const p = await sitePages.findOne({ slug, system });
    if (!p || !isLive(p)) return null;
    return toPublic(p, p, await expandBlocks(p.sections));
  });
}

export type MediaRef = { id: string; url: string; alt: string; width: number | null; height: number | null; kind: "image" | "document"; name: string; caption: string };
export type PageModules = {
  media: Record<string, MediaRef>;
  programmes: { id: string; name: string; name_bn?: string; audience: string; summary: string; summary_bn?: string; icon: string; tag?: string; ctaLabel?: string; href?: string }[];
  faqs: { id: string; question: string; question_bn?: string; answer: string; answer_bn?: string; category: string }[];
  testimonials: { id: string; quote: string; quote_bn?: string; name: string; role?: string; organisation?: string; photo?: string | null }[];
  partners: { id: string; name: string; type: string; description?: string; logo?: string | null; website?: string }[];
  team: { id: string; name: string; role: string; role_bn?: string; group: "leadership" | "team" | "advisory"; bio?: string; photo?: string | null }[];
  gallery: Record<string, MediaRef[]>;
};

const ID24 = /^[a-f0-9]{24}$/;
function collectMediaIds(x: unknown, out: Set<string>) {
  if (Array.isArray(x)) x.forEach((i) => collectMediaIds(i, out));
  else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) (k === "media" || k === "image" || k.endsWith("MediaId") || k === "shareImage") && typeof v === "string" && ID24.test(v) ? out.add(v) : collectMediaIds(v, out);
}

/** Everything the sections on a page need from the content modules, loaded in one go. */
export async function loadPageModules(sections: Section[], extraMediaIds: string[] = []): Promise<PageModules> {
  const c = await cols();
  const types = new Set(sections.map((s) => s.type));
  const live = { publish: "Published" } as const;
  const [programmes, faqs, testimonials, partners, team] = await Promise.all([
    types.has("programmes") ? c.programmes.find(live).sort({ order: 1 }).toArray() : [],
    types.has("faq") ? c.faqs.find(live).sort({ order: 1 }).toArray() : [],
    types.has("testimonials") ? c.testimonials.find({ ...live, "consent.recorded": true }).sort({ order: 1 }).toArray() : [],
    types.has("partners") ? c.partners.find(live).sort({ order: 1 }).toArray() : [],
    types.has("team") ? c.team.find(live).sort({ order: 1 }).toArray() : [],
  ]);
  const ids = new Set<string>(extraMediaIds.filter((x) => ID24.test(x)));
  collectMediaIds(sections.map((s) => s.data), ids);
  for (const t of testimonials) if (t.photoMediaId) ids.add(t.photoMediaId);
  for (const p of partners) if (p.logoMediaId) ids.add(p.logoMediaId);
  for (const t of team) if (t.photoMediaId) ids.add(t.photoMediaId);
  const galleryCats = sections.filter((s) => s.type === "gallery").map((s) => String(s.data.category ?? ""));
  const [mediaDocs, galleryDocs] = await Promise.all([
    ids.size ? c.media.find({ _id: { $in: [...ids].map((x) => new ObjectId(x)) }, deletedAt: null }).toArray() : [],
    galleryCats.length ? c.media.find({ kind: "image", deletedAt: null, ...(galleryCats.every(Boolean) ? { category: { $in: galleryCats } } : {}) }).sort({ createdAt: -1 }).limit(200).toArray() : [],
  ]);
  const ref = (m: (typeof mediaDocs)[number]): MediaRef => ({ id: m._id.toHexString(), url: mediaUrl(m.fileId), alt: m.alt, width: m.width ?? null, height: m.height ?? null, kind: m.kind, name: m.name, caption: m.caption ?? "" });
  const media = Object.fromEntries(mediaDocs.map((m) => [m._id.toHexString(), ref(m)]));
  const url = (id?: string | null) => (id && media[id] ? media[id].url : null);
  const gallery: Record<string, MediaRef[]> = {};
  for (const cat of galleryCats) gallery[cat] = galleryDocs.filter((m) => !cat || m.category === cat).map(ref);
  return {
    media,
    gallery,
    programmes: programmes.map((p) => ({ id: p._id.toHexString(), name: p.name, name_bn: p.name_bn, audience: p.audience, summary: p.summary, summary_bn: p.summary_bn, icon: p.icon, tag: p.tag, ctaLabel: p.ctaLabel, href: p.href })),
    faqs: faqs.map((f) => ({ id: f._id.toHexString(), question: f.question, question_bn: f.question_bn, answer: f.answer, answer_bn: f.answer_bn, category: f.category })),
    testimonials: testimonials.map((t) => ({ id: t._id.toHexString(), quote: t.quote, quote_bn: t.quote_bn, name: t.name, role: t.role, organisation: t.organisation, photo: url(t.photoMediaId) })),
    partners: partners.map((p) => ({ id: p._id.toHexString(), name: p.name, type: p.type, description: p.description, logo: url(p.logoMediaId), website: p.website })),
    team: team.map((t) => ({ id: t._id.toHexString(), name: t.name, role: t.role, role_bn: t.role_bn, group: t.group, bio: t.bio, photo: url(t.photoMediaId) })),
  };
}

export function getPublicPageModules(page: PublicPage) {
  return cached(`modules:${page.slug}:${page.updatedAt}`, () => loadPageModules(page.sections, page.seo.shareImage ? [page.seo.shareImage] : []));
}

// ───────── Policies, news
export function getPublicPolicy(slug: string) {
  return cached(`policy:${slug}`, async () => {
    const { policies } = await cols();
    const p = await policies.findOne({ slug, publish: "Published" });
    return p ? { slug: p.slug, title: p.title, body: p.body, version: p.version, effectiveDate: p.effectiveDate ?? null, legalReviewed: p.legalReviewed } : null;
  });
}

export function listPublicPolicies() {
  return cached("policies", async () => {
    const { policies } = await cols();
    return (await policies.find({ publish: "Published" }, { projection: { slug: 1, title: 1 } }).sort({ slug: 1 }).toArray()).map((p) => ({ slug: p.slug, title: p.title }));
  });
}

export type PublicArticle = { kind: "news" | "stories"; slug: string; title: string; category: string; author: string; date: string; excerpt: string; bodyMd: string; cover: MediaRef | null; seo: { title?: string; description?: string; canonical?: string; noindex?: boolean } };

async function articleOut(kind: "news" | "stories", a: NewsDoc | StoryDoc, fromDraft = false): Promise<PublicArticle> {
  const d = (fromDraft && a.draft ? a.draft : null) as Record<string, string> | null;
  const bodyMd = d ? d.bodyMd : kind === "news" ? ((a as NewsDoc).body ?? "") : ((a as StoryDoc).bodyMd ?? ((a as StoryDoc).body ?? []).join("\n\n"));
  const coverId = (d?.coverMediaId ?? a.coverMediaId) || null;
  const mods = coverId ? await loadPageModules([], [coverId]) : null;
  return {
    kind, slug: d?.slug ?? a.slug, title: d?.title ?? a.title, category: d?.category ?? a.category, author: d?.author ?? (a as NewsDoc).author ?? "", date: a.date,
    excerpt: d?.excerpt ?? a.excerpt, bodyMd, cover: coverId ? (mods?.media[coverId] ?? null) : null,
    seo: { title: d?.seoTitle ?? a.seoTitle, description: d?.seoDescription ?? a.seoDescription, canonical: d?.canonical ?? a.canonical, noindex: !!(d ? (d as unknown as { noindex?: boolean }).noindex : a.noindex) },
  };
}

export function getPublicArticle(kind: "news" | "stories", slug: string) {
  return cached(`article:${kind}:${slug}`, async () => {
    const c = await cols();
    const a = await (kind === "news" ? c.news : c.stories).findOne({ slug, publish: "Published" } as never);
    return a ? articleOut(kind, a as NewsDoc) : null;
  });
}

// ───────── Preview (signed link from the Admin Panel)
export async function getPreview(token: string) {
  const t = verifyPreview(token);
  if (!t) return null;
  const c = await cols();
  const id = new ObjectId(t.id);
  if (t.kind === "page") {
    const p = await c.sitePages.findOne({ _id: id });
    if (!p) return null;
    const content = pageDraft(p);
    const page = toPublic(p, content, await expandBlocks(content.sections));
    return { kind: "page" as const, page, modules: await loadPageModules(page.sections), expiresAt: new Date(t.exp * 1000).toISOString() };
  }
  if (t.kind === "policy") {
    const p = await c.policies.findOne({ _id: id });
    if (!p) return null;
    return { kind: "policy" as const, policy: { slug: p.slug, title: p.draft?.title ?? p.title, body: p.draft?.body ?? p.body, version: p.version, effectiveDate: p.effectiveDate ?? null, legalReviewed: p.legalReviewed }, expiresAt: new Date(t.exp * 1000).toISOString() };
  }
  const kind = t.kind === "news" ? "news" : "stories";
  const a = await (kind === "news" ? c.news : c.stories).findOne({ _id: id } as never);
  if (!a) return null;
  return { kind: "article" as const, article: await articleOut(kind, a as NewsDoc, true), expiresAt: new Date(t.exp * 1000).toISOString() };
}

// ───────── Sitemap
export async function sitemapEntries() {
  const c = await cols();
  const [pages, news, stories, policies] = await Promise.all([
    c.sitePages.find({ publish: "Published", publishedAt: { $ne: null }, archivedAt: null, "seo.noindex": { $ne: true } }, { projection: { slug: 1, system: 1, publishedAt: 1 } }).toArray(),
    c.news.find({ publish: "Published", noindex: { $ne: true } }, { projection: { slug: 1, updatedAt: 1 } }).toArray(),
    c.stories.find({ publish: "Published", noindex: { $ne: true } }, { projection: { slug: 1, updatedAt: 1 } }).toArray(),
    c.policies.find({ publish: "Published" }, { projection: { slug: 1, updatedAt: 1 } }).toArray(),
  ]);
  return [
    ...pages.map((p) => ({ path: p.system ? (p.slug === "home" ? "/" : `/${p.slug}/`) : `/p/${p.slug}/`, lastModified: p.publishedAt ?? undefined })),
    ...news.map((n) => ({ path: `/news/${n.slug}/`, lastModified: n.updatedAt })),
    ...stories.map((s) => ({ path: `/stories/${s.slug}/`, lastModified: s.updatedAt })),
    ...policies.map((p) => ({ path: `/policies/${p.slug}/`, lastModified: p.updatedAt })),
  ];
}

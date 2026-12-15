import "server-only";
import { ObjectId, type Collection } from "mongodb";
import { slugify, todayISO, WEBSITE_DEFAULTS, sectionDef, type NavItem, type Section, type Seo, type WebsiteSettings, type Workflow, type PageTemplate } from "@ysb/shared";
import { cols } from "../db/collections";
import type { ArticleDraft, NewsDoc, RevisionDoc, SitePageDoc, StoryDoc } from "../db/types";
import type { Viewer } from "../auth/session";
import { badRequest, conflict, forbidden, notFound } from "../http";
import { cleanHref, cleanSections, cleanSeo, cleanText, newSectionId, validateForPublish } from "../cms/sanitize";
import { markdownToText } from "../cms/markdown";
import { signPreview } from "../cms/preview";
import { transition, type WfAction, type WfPerms } from "../cms/workflow";
import { audit, bumpContentVersion } from "./platform";
import { invalidateCatalog } from "./catalog";

/**
 * Content management: pages, news, stories, revisions, scheduling, previews, navigation and website settings.
 * Every function checks permissions itself (the route checks are a first line only) and writes the audit log.
 * Public reads live in services/content.ts and only ever see live fields.
 */
const now = () => new Date();
const id24 = (v: string) => {
  if (!/^[a-f0-9]{24}$/.test(v)) throw notFound("Not found.");
  return new ObjectId(v);
};
export const wfPerms = (v: Viewer): WfPerms => ({ edit: v.perms.has("content.edit"), review: v.perms.has("content.review"), publish: v.perms.has("content.publish") });
const need = (v: Viewer, p: Parameters<Viewer["perms"]["has"]>[0], msg?: string) => {
  if (!v.perms.has(p)) throw forbidden(msg);
};

/** Bump the shared version so the website drops cached pages, chrome and the catalog. */
async function published() {
  invalidateCatalog();
  await bumpContentVersion();
}

// ───────────────────────── Website settings
export async function getWebsiteSettings(): Promise<WebsiteSettings> {
  const { settings } = await cols();
  const d = await settings.findOne({ _id: "website" });
  const v = (d?.value ?? {}) as Partial<WebsiteSettings>;
  return { ...WEBSITE_DEFAULTS, ...v, social: { ...WEBSITE_DEFAULTS.social, ...(v.social ?? {}) } };
}

export async function updateWebsiteSettings(v: Viewer, patch: Partial<WebsiteSettings>) {
  need(v, "settings.website");
  if ("requireApproval" in patch && !v.perms.has("settings.manage")) throw forbidden("Only platform administrators can change the approval rule.");
  const cur = await getWebsiteSettings();
  const next: WebsiteSettings = { ...cur };
  const str = (k: keyof WebsiteSettings, max: number) => {
    if (typeof patch[k] === "string") (next as Record<string, unknown>)[k] = cleanText(patch[k], max);
  };
  str("siteName", 80); str("tagline", 120); str("headerCtaLabel", 30); str("footerTagline", 300); str("footerNote", 300);
  str("contactEmail", 120); str("contactPhone", 40); str("address", 200); str("seoTitleTemplate", 80); str("seoDescription", 170); str("maintenanceMessage", 300);
  if (typeof patch.headerCtaHref === "string") next.headerCtaHref = cleanHref(patch.headerCtaHref) || "/register";
  if (patch.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next.contactEmail)) throw badRequest("Enter a valid email address.", { contactEmail: "Invalid email" });
  if (typeof patch.brandColor === "string") {
    if (!/^#[0-9a-f]{6}$/i.test(patch.brandColor)) throw badRequest("Brand colour must be a hex value like #15803d.", { brandColor: "Invalid colour" });
    next.brandColor = patch.brandColor.toLowerCase();
  }
  if (patch.font && ["inter", "system", "hind"].includes(patch.font)) next.font = patch.font;
  if (typeof patch.seoShareImage === "string") next.seoShareImage = /^[a-f0-9]{24}$/.test(patch.seoShareImage) ? patch.seoShareImage : "";
  for (const k of ["blockIndexing", "languageSwitch", "maintenance", "requireApproval"] as const) if (typeof patch[k] === "boolean") next[k] = patch[k];
  if (patch.social) {
    next.social = {};
    for (const k of ["facebook", "linkedin", "youtube", "instagram", "x"] as const) {
      const u = String(patch.social[k] ?? "");
      if (u && !/^https:\/\//i.test(u)) throw badRequest(`The ${k} link must start with https://`, { [k]: "Use https://" });
      if (u) next.social[k] = cleanText(u, 200);
    }
  }
  const { settings } = await cols();
  await settings.updateOne({ _id: "website" }, { $set: { value: next, updatedBy: v.user._id, updatedAt: now() } }, { upsert: true });
  const changed = (Object.keys(patch) as (keyof WebsiteSettings)[]).filter((k) => JSON.stringify(cur[k]) !== JSON.stringify(next[k]));
  await audit(v, "Website settings changed", changed.join(", ") || "no changes", { targetType: "website_settings", meta: { changed } });
  await published();
  return next;
}

// ───────────────────────── Revisions
async function snapshot(entityType: RevisionDoc["entityType"], entityId: ObjectId, title: string, data: Record<string, unknown>, reason: RevisionDoc["reason"], v: Viewer | null) {
  const { revisions } = await cols();
  const last = await revisions.find({ entityType, entityId }).sort({ version: -1 }).limit(1).next();
  await revisions.insertOne({ _id: new ObjectId(), entityType, entityId, version: (last?.version ?? 0) + 1, title, snapshot: data, reason, by: v?.user._id ?? null, byName: v?.user.name ?? "Scheduler", at: now() });
}

export async function listRevisions(v: Viewer, entityType: RevisionDoc["entityType"], id: string) {
  need(v, "content.view");
  const { revisions } = await cols();
  const rows = await revisions.find({ entityType, entityId: id24(id) }).sort({ version: -1 }).limit(100).toArray();
  return rows.map((r) => ({ id: r._id.toHexString(), version: r.version, title: r.title, reason: r.reason, by: r.byName, at: r.at.toISOString() }));
}

const PAST: Record<Exclude<WfAction, "save">, string> = {
  submit: "submitted for review", approve: "approved", return: "returned for changes", publish: "published",
  schedule: "scheduled", unpublish: "unpublished", archive: "archived", restore: "restored",
};

// ───────────────────────── Pages
const PAGE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
type PageContent = { title: string; sections: Section[]; seo: Seo };

const pageLive = (p: SitePageDoc) => !!p.publishedAt && p.publish === "Published" && !p.archivedAt;
const pageDraft = (p: SitePageDoc): PageContent => (p.draft as PageContent | null) ?? { title: p.title, sections: p.sections, seo: p.seo };

export function templateSections(template: PageTemplate, title: string): Section[] {
  const s = (type: string, data: Record<string, unknown>): Section => ({ id: newSectionId(), type, data: { ...(sectionDef(type)?.defaults ?? {}), ...data } });
  switch (template) {
    case "information":
      return [s("page_header", { title, eyebrow: "" }), s("text", { title: "", body: "Write the page content here." }), s("faq", { title: "Questions", source: "inline", items: [] })];
    case "programme":
      return [
        s("page_header", { title, eyebrow: "Programme" }),
        s("feature_grid", { title: "What participants get", layout: "cards", columns: "3", items: [] }),
        s("steps", { title: "How to take part", items: [{ title: "Apply", body: "" }, { title: "Get selected", body: "" }, { title: "Join the programme", body: "" }] }),
        s("faq", { title: "Questions", source: "inline", items: [] }),
        s("cta", { title: "Ready to apply?", buttons: [{ label: "Apply now", href: "/register", style: "primary" }], style: "dark" }),
      ];
    case "campaign":
      return [
        s("hero", { title, body: "", primaryLabel: "Take part", primaryHref: "/register", showcase: "none", stats: [] }),
        s("feature_grid", { title: "Why it matters", layout: "tiles", columns: "3", items: [] }),
        s("testimonials", { title: "What people say" }),
        s("cta", { title: "Join the campaign", buttons: [{ label: "Sign up", href: "/register", style: "primary" }], style: "dark" }),
      ];
    default:
      return [s("page_header", { title })];
  }
}

function pageRow(p: SitePageDoc, names: Map<string, string>) {
  return {
    id: p._id.toHexString(),
    slug: p.slug,
    path: p.system ? (p.slug === "home" ? "/" : `/${p.slug}`) : `/p/${p.slug}`,
    title: pageDraft(p).title,
    system: p.system,
    template: p.template,
    workflow: (p.workflow ?? (pageLive(p) ? "published" : "draft")) as Workflow,
    live: pageLive(p),
    pendingChanges: !!p.draft,
    scheduledAt: p.scheduledAt?.toISOString() ?? null,
    updatedAt: p.updatedAt.toISOString(),
    updatedBy: p.updatedBy ? (names.get(p.updatedBy.toHexString()) ?? "") : "",
  };
}

async function nameMap(ids: (ObjectId | null | undefined)[]) {
  const { users } = await cols();
  const list = [...new Set(ids.filter(Boolean).map((x) => x!.toHexString()))].map((x) => new ObjectId(x));
  const rows = list.length ? await users.find({ _id: { $in: list } }, { projection: { name: 1 } }).toArray() : [];
  return new Map(rows.map((r) => [r._id.toHexString(), r.name]));
}

export async function listPages(v: Viewer) {
  need(v, "content.view");
  const { sitePages } = await cols();
  const rows = await sitePages.find({}).sort({ system: -1, slug: 1 }).toArray();
  const names = await nameMap(rows.map((r) => r.updatedBy));
  return rows.map((r) => pageRow(r, names));
}

export async function getPageForEdit(v: Viewer, id: string) {
  need(v, "content.view");
  const { sitePages } = await cols();
  const p = await sitePages.findOne({ _id: id24(id) });
  if (!p) throw notFound("Page not found.");
  const names = await nameMap([p.updatedBy, p.reviewRequestedBy, p.approvedBy, p.publishedBy]);
  return {
    ...pageRow(p, names),
    content: pageDraft(p),
    liveContent: pageLive(p) ? { title: p.title, sections: p.sections, seo: p.seo } : null,
    reviewNote: p.reviewNote ?? null,
    reviewRequestedBy: p.reviewRequestedBy ? (names.get(p.reviewRequestedBy.toHexString()) ?? "") : null,
    publishedAt: p.publishedAt?.toISOString() ?? null,
    version: p.version ?? 0,
    requireApproval: (await getWebsiteSettings()).requireApproval,
  };
}

export async function createPage(v: Viewer, input: { title: string; slug?: string; template: PageTemplate }) {
  need(v, "content.edit");
  const title = cleanText(input.title, 160);
  if (title.length < 2) throw badRequest("Add a page title.", { title: "Required" });
  const slug = input.slug ? input.slug.toLowerCase() : slugify(title);
  if (!PAGE_SLUG.test(slug) || slug.length > 80) throw badRequest("Use lower-case letters, numbers and hyphens for the address.", { slug: "Invalid address" });
  const { sitePages } = await cols();
  if (await sitePages.findOne({ slug, system: false })) throw conflict("A page already uses that address.");
  const t = now();
  const sections = templateSections(input.template, title);
  const doc: SitePageDoc = {
    _id: new ObjectId(), slug, system: false, template: input.template, title, sections: [], seo: {}, publish: "Draft",
    draft: { title, sections, seo: {} }, workflow: "draft", version: 0, createdAt: t, updatedAt: t, updatedBy: v.user._id,
  };
  await sitePages.insertOne(doc);
  await audit(v, "Page created", title, { targetType: "page", targetId: doc._id.toHexString(), meta: { slug, template: input.template } });
  return { id: doc._id.toHexString() };
}

export async function savePage(v: Viewer, id: string, input: { title?: string; sections?: unknown; seo?: unknown; slug?: string }) {
  const { sitePages } = await cols();
  const p = await sitePages.findOne({ _id: id24(id) });
  if (!p) throw notFound("Page not found.");
  const { requireApproval } = await getWebsiteSettings();
  const r = transition({ workflow: p.workflow ?? "draft", live: pageLive(p), hasDraft: !!p.draft }, "save", wfPerms(v), requireApproval);
  if (!r.ok) throw forbidden(r.error);
  const cur = pageDraft(p);
  const next: PageContent = {
    title: input.title !== undefined ? cleanText(input.title, 160) || cur.title : cur.title,
    sections: input.sections !== undefined ? cleanSections(input.sections, cur.sections) : cur.sections,
    seo: input.seo !== undefined ? cleanSeo(input.seo) : cur.seo,
  };
  const set: Partial<SitePageDoc> = { draft: next, workflow: r.workflow, updatedAt: now(), updatedBy: v.user._id, reviewNote: null, scheduledAt: null };
  if (input.slug !== undefined && input.slug !== p.slug) {
    if (p.system) throw badRequest("Built-in pages keep their address.");
    if (pageLive(p) && !v.perms.has("content.publish")) throw forbidden("Changing a live page's address needs the Publish permission.");
    const slug = input.slug.toLowerCase();
    if (!PAGE_SLUG.test(slug)) throw badRequest("Use lower-case letters, numbers and hyphens for the address.", { slug: "Invalid address" });
    if (await sitePages.findOne({ slug, system: false, _id: { $ne: p._id } })) throw conflict("A page already uses that address.");
    set.slug = slug;
  }
  await sitePages.updateOne({ _id: p._id }, { $set: set });
  await audit(v, "Page draft saved", next.title, { targetType: "page", targetId: id });
  return getPageForEdit(v, id);
}

/** Copy pending content live: revision snapshot, then the live fields, then clear the draft. */
async function goLivePage(p: SitePageDoc, v: Viewer | null) {
  const { sitePages } = await cols();
  const c = pageDraft(p);
  const problems = validateForPublish(c.title, c.sections, c.seo);
  if (problems.length) throw badRequest(`Fix these before publishing: ${problems.slice(0, 5).join(" ")}`);
  const version = (p.version ?? 0) + 1;
  await snapshot("page", p._id, c.title, { ...c, slug: p.slug }, "publish", v);
  await sitePages.updateOne(
    { _id: p._id },
    {
      $set: {
        title: c.title, sections: c.sections, seo: c.seo, publish: "Published", publishedAt: now(), publishedBy: v?.user._id ?? null,
        draft: null, workflow: "published", scheduledAt: null, reviewNote: null, archivedAt: null, version, updatedAt: now(),
      },
    },
  );
  await published();
}

export async function pageAction(v: Viewer, id: string, action: Exclude<WfAction, "save">, opts: { note?: string; at?: string } = {}) {
  const { sitePages } = await cols();
  const p = await sitePages.findOne({ _id: id24(id) });
  if (!p) throw notFound("Page not found.");
  if (p.system && (action === "unpublish" || action === "archive")) throw badRequest("Built-in pages can't be taken offline. Hide or change their sections instead.");
  const { requireApproval } = await getWebsiteSettings();
  const r = transition({ workflow: p.workflow ?? (pageLive(p) ? "published" : "draft"), live: pageLive(p), hasDraft: !!p.draft }, action, wfPerms(v), requireApproval);
  if (!r.ok) throw badRequest(r.error);
  const title = pageDraft(p).title;
  const t = now();
  switch (action) {
    case "submit":
      await sitePages.updateOne({ _id: p._id }, { $set: { workflow: "in_review", reviewRequestedBy: v.user._id, reviewRequestedAt: t, reviewNote: null, updatedAt: t } });
      break;
    case "approve":
      await sitePages.updateOne({ _id: p._id }, { $set: { workflow: "approved", approvedBy: v.user._id, updatedAt: t } });
      break;
    case "return":
      if (!opts.note?.trim()) throw badRequest("Add a note so the editor knows what to change.", { note: "Required" });
      await sitePages.updateOne({ _id: p._id }, { $set: { workflow: "draft", reviewNote: cleanText(opts.note, 1000), updatedAt: t } });
      break;
    case "publish":
      await goLivePage(p, v);
      break;
    case "schedule": {
      const at = new Date(opts.at ?? "");
      if (Number.isNaN(at.getTime()) || at.getTime() < Date.now() + 60_000) throw badRequest("Choose a time at least a minute from now.", { at: "Invalid time" });
      const c = pageDraft(p);
      const problems = validateForPublish(c.title, c.sections, c.seo);
      if (problems.length) throw badRequest(`Fix these before scheduling: ${problems.slice(0, 5).join(" ")}`);
      await sitePages.updateOne({ _id: p._id }, { $set: { workflow: "scheduled", scheduledAt: at, updatedAt: t } });
      break;
    }
    case "unpublish":
      // The live version becomes the pending draft again (unless there already is one), so nothing is lost.
      await sitePages.updateOne({ _id: p._id }, { $set: { publish: "Unpublished", workflow: "draft", draft: p.draft ?? { title: p.title, sections: p.sections, seo: p.seo }, updatedAt: t } });
      await published();
      break;
    case "archive":
      await sitePages.updateOne({ _id: p._id }, { $set: { publish: "Unpublished", workflow: "archived", archivedAt: t, draft: p.draft ?? { title: p.title, sections: p.sections, seo: p.seo }, updatedAt: t } });
      await published();
      break;
    case "restore":
      await sitePages.updateOne({ _id: p._id }, { $set: { workflow: "draft", archivedAt: null, updatedAt: t } });
      break;
  }
  await audit(v, `Page ${PAST[action]}`, title, { targetType: "page", targetId: id, meta: opts.at ? { at: opts.at } : opts.note ? { note: opts.note } : undefined });
  return getPageForEdit(v, id);
}

export async function duplicatePage(v: Viewer, id: string) {
  need(v, "content.edit");
  const { sitePages } = await cols();
  const p = await sitePages.findOne({ _id: id24(id) });
  if (!p) throw notFound("Page not found.");
  const c = pageDraft(p);
  let slug = `${p.system ? p.slug : p.slug}-copy`;
  for (let i = 2; await sitePages.findOne({ slug, system: false }); i++) slug = `${p.slug}-copy-${i}`;
  const t = now();
  const doc: SitePageDoc = {
    _id: new ObjectId(), slug, system: false, template: p.template, title: `${c.title} (copy)`, sections: [], seo: {}, publish: "Draft",
    // System sections (directories, forms) belong to their built-in page, so copies leave them out.
    draft: { title: `${c.title} (copy)`, sections: c.sections.filter((s) => !sectionDef(s.type)?.system).map((s) => ({ ...s, id: newSectionId() })), seo: { ...c.seo, canonical: "" } },
    workflow: "draft", version: 0, createdAt: t, updatedAt: t, updatedBy: v.user._id,
  };
  await sitePages.insertOne(doc);
  await audit(v, "Page duplicated", c.title, { targetType: "page", targetId: doc._id.toHexString(), meta: { from: id } });
  return { id: doc._id.toHexString() };
}

export async function deletePage(v: Viewer, id: string) {
  need(v, "content.publish");
  const { sitePages } = await cols();
  const p = await sitePages.findOne({ _id: id24(id) });
  if (!p) throw notFound("Page not found.");
  if (p.system) throw badRequest("Built-in pages can't be deleted.");
  if (pageLive(p)) throw badRequest("Unpublish or archive the page before deleting it.");
  await sitePages.deleteOne({ _id: p._id });
  await audit(v, "Page deleted", pageDraft(p).title, { targetType: "page", targetId: id });
  return { deleted: true };
}

// ───────────────────────── News & stories
type ArticleKind = "news" | "stories";
const articleColl = async (kind: ArticleKind) => {
  const c = await cols();
  return (kind === "news" ? c.news : c.stories) as unknown as Collection<NewsDoc & StoryDoc>;
};
type ArticleDoc = NewsDoc & StoryDoc;
const articleLive = (a: ArticleDoc) => a.publish === "Published";
function articleDraft(a: ArticleDoc, kind: ArticleKind): ArticleDraft {
  if (a.draft) return a.draft as ArticleDraft;
  const bodyMd = kind === "news" ? (a.body as unknown as string) ?? "" : a.bodyMd ?? (Array.isArray(a.body) ? a.body.join("\n\n") : "");
  return {
    title: a.title, slug: a.slug, category: a.category, author: a.author ?? "", excerpt: a.excerpt ?? "", bodyMd,
    coverMediaId: a.coverMediaId ?? null, featured: !!a.featured, seoTitle: a.seoTitle ?? "", seoDescription: a.seoDescription ?? "", canonical: a.canonical ?? "", noindex: !!a.noindex,
  };
}

export async function listArticles(v: Viewer, kind: ArticleKind) {
  need(v, "content.view");
  const coll = await articleColl(kind);
  const rows = await coll.find({}).sort({ date: -1, createdAt: -1 }).limit(500).toArray();
  const names = await nameMap(rows.map((r) => r.updatedBy));
  return rows
    // Member-submitted stories not yet accepted stay in the moderation queue, not the editorial list.
    .filter((r) => !(kind === "stories" && r.submittedBy && !r.workflow && r.publish !== "Published"))
    .map((r) => ({
      id: r._id.toHexString(),
      kind,
      title: articleDraft(r, kind).title,
      slug: r.slug,
      category: articleDraft(r, kind).category,
      date: r.date,
      workflow: (r.workflow ?? (articleLive(r) ? "published" : "draft")) as Workflow,
      live: articleLive(r),
      pendingChanges: !!r.draft,
      featured: !!r.featured,
      scheduledAt: r.scheduledAt?.toISOString() ?? null,
      updatedBy: r.updatedBy ? (names.get(r.updatedBy.toHexString()) ?? "") : "",
      updatedAt: r.updatedAt.toISOString(),
    }));
}

export async function getArticleForEdit(v: Viewer, kind: ArticleKind, id: string) {
  need(v, "content.view");
  const coll = await articleColl(kind);
  const a = await coll.findOne({ _id: id24(id) });
  if (!a) throw notFound("Article not found.");
  return {
    id, kind, workflow: (a.workflow ?? (articleLive(a) ? "published" : "draft")) as Workflow, live: articleLive(a), pendingChanges: !!a.draft,
    content: articleDraft(a, kind), reviewNote: a.reviewNote ?? null, scheduledAt: a.scheduledAt?.toISOString() ?? null,
    publishedAt: a.publishedAt?.toISOString() ?? null, date: a.date, communitySubmission: !!a.submittedBy,
    requireApproval: (await getWebsiteSettings()).requireApproval,
  };
}

function cleanArticle(input: Partial<ArticleDraft>, cur: ArticleDraft): ArticleDraft {
  const slug = input.slug !== undefined ? input.slug.toLowerCase().trim() : cur.slug;
  if (slug && !PAGE_SLUG.test(slug)) throw badRequest("Use lower-case letters, numbers and hyphens for the address.", { slug: "Invalid address" });
  return {
    title: input.title !== undefined ? cleanText(input.title, 200) : cur.title,
    slug: slug || cur.slug,
    category: input.category !== undefined ? cleanText(input.category, 60) : cur.category,
    author: input.author !== undefined ? cleanText(input.author, 80) : cur.author,
    excerpt: input.excerpt !== undefined ? cleanText(input.excerpt, 300) : cur.excerpt,
    bodyMd: input.bodyMd !== undefined ? cleanText(input.bodyMd, 60000) : cur.bodyMd,
    coverMediaId: input.coverMediaId !== undefined ? (/^[a-f0-9]{24}$/.test(String(input.coverMediaId)) ? String(input.coverMediaId) : null) : cur.coverMediaId,
    featured: input.featured !== undefined ? !!input.featured : cur.featured,
    seoTitle: input.seoTitle !== undefined ? cleanText(input.seoTitle, 70) : cur.seoTitle,
    seoDescription: input.seoDescription !== undefined ? cleanText(input.seoDescription, 170) : cur.seoDescription,
    canonical: input.canonical !== undefined ? (/^https:\/\//.test(input.canonical) ? cleanText(input.canonical, 300) : "") : cur.canonical,
    noindex: input.noindex !== undefined ? !!input.noindex : cur.noindex,
  };
}

export async function createArticle(v: Viewer, kind: ArticleKind, input: { title: string }) {
  need(v, "content.edit");
  const title = cleanText(input.title, 200);
  if (title.length < 2) throw badRequest("Add a title.", { title: "Required" });
  const coll = await articleColl(kind);
  let slug = slugify(title).slice(0, 80) || "article";
  for (let i = 2; await coll.findOne({ slug }); i++) slug = `${slugify(title).slice(0, 76)}-${i}`;
  const t = now();
  const draft: ArticleDraft = { title, slug, category: kind === "news" ? "Announcements" : "Founder interview", author: v.user.name, excerpt: "", bodyMd: "", coverMediaId: null, featured: false };
  const base = { _id: new ObjectId(), slug, title, date: todayISO(), category: draft.category, excerpt: "", author: v.user.name, publish: "Draft" as const, draft, workflow: "draft" as Workflow, version: 0, createdAt: t, updatedAt: t, updatedBy: v.user._id };
  const doc = kind === "news" ? { ...base, body: "" } : { ...base, body: [], bodyMd: "", minutes: 1 };
  await coll.insertOne(doc as never);
  await audit(v, kind === "news" ? "News article created" : "Story created", title, { targetType: kind, targetId: base._id.toHexString() });
  return { id: base._id.toHexString() };
}

export async function saveArticle(v: Viewer, kind: ArticleKind, id: string, input: Partial<ArticleDraft>) {
  const coll = await articleColl(kind);
  const a = await coll.findOne({ _id: id24(id) });
  if (!a) throw notFound("Article not found.");
  const { requireApproval } = await getWebsiteSettings();
  const r = transition({ workflow: a.workflow ?? (articleLive(a) ? "published" : "draft"), live: articleLive(a), hasDraft: !!a.draft }, "save", wfPerms(v), requireApproval);
  if (!r.ok) throw forbidden(r.error);
  const next = cleanArticle(input, articleDraft(a, kind));
  if (next.slug !== a.slug && (await coll.findOne({ slug: next.slug, _id: { $ne: a._id } }))) throw conflict("Another article already uses that address.");
  await coll.updateOne({ _id: a._id }, { $set: { draft: next, workflow: r.workflow, updatedAt: now(), updatedBy: v.user._id, reviewNote: null, scheduledAt: null } });
  await audit(v, "Article draft saved", next.title, { targetType: kind, targetId: id });
  return getArticleForEdit(v, kind, id);
}

async function goLiveArticle(kind: ArticleKind, a: ArticleDoc, v: Viewer | null) {
  const coll = await articleColl(kind);
  const d = articleDraft(a, kind);
  if (!d.title.trim()) throw badRequest("Add a title before publishing.");
  if (!d.bodyMd.trim()) throw badRequest("Write the article before publishing.");
  const excerpt = d.excerpt || markdownToText(d.bodyMd, 220);
  const minutes = Math.max(1, Math.round(d.bodyMd.split(/\s+/).length / 200));
  await snapshot(kind === "news" ? "news" : "story", a._id, d.title, { ...d }, "publish", v);
  const live: Record<string, unknown> = {
    title: d.title, slug: d.slug, category: d.category, author: d.author, excerpt, coverMediaId: d.coverMediaId ?? null, featured: !!d.featured,
    seoTitle: d.seoTitle, seoDescription: d.seoDescription, canonical: d.canonical, noindex: !!d.noindex,
    publish: "Published", publishedAt: now(), publishedBy: v?.user._id ?? null, draft: null, workflow: "published", scheduledAt: null, reviewNote: null,
    version: (a.version ?? 0) + 1, updatedAt: now(),
    ...(a.publishedAt ? {} : { date: todayISO() }),
  };
  if (kind === "news") live.body = d.bodyMd;
  else {
    live.bodyMd = d.bodyMd;
    // Older clients (the mobile app) read paragraphs; keep them in step with the Markdown.
    live.body = d.bodyMd.split(/\n{2,}/).map((p) => markdownToText(p, 5000)).filter(Boolean);
    live.minutes = minutes;
  }
  await coll.updateOne({ _id: a._id }, { $set: live });
  await published();
}

export async function articleAction(v: Viewer, kind: ArticleKind, id: string, action: Exclude<WfAction, "save">, opts: { note?: string; at?: string } = {}) {
  const coll = await articleColl(kind);
  const a = await coll.findOne({ _id: id24(id) });
  if (!a) throw notFound("Article not found.");
  const { requireApproval } = await getWebsiteSettings();
  const r = transition({ workflow: a.workflow ?? (articleLive(a) ? "published" : "draft"), live: articleLive(a), hasDraft: !!a.draft }, action, wfPerms(v), requireApproval);
  if (!r.ok) throw badRequest(r.error);
  const t = now();
  const d = articleDraft(a, kind);
  switch (action) {
    case "submit":
      await coll.updateOne({ _id: a._id }, { $set: { workflow: "in_review", reviewRequestedBy: v.user._id, reviewRequestedAt: t, updatedAt: t } });
      break;
    case "approve":
      await coll.updateOne({ _id: a._id }, { $set: { workflow: "approved", approvedBy: v.user._id, updatedAt: t } });
      break;
    case "return":
      if (!opts.note?.trim()) throw badRequest("Add a note so the editor knows what to change.", { note: "Required" });
      await coll.updateOne({ _id: a._id }, { $set: { workflow: "draft", reviewNote: cleanText(opts.note, 1000), updatedAt: t } });
      break;
    case "publish":
      await goLiveArticle(kind, a, v);
      break;
    case "schedule": {
      const at = new Date(opts.at ?? "");
      if (Number.isNaN(at.getTime()) || at.getTime() < Date.now() + 60_000) throw badRequest("Choose a time at least a minute from now.", { at: "Invalid time" });
      await coll.updateOne({ _id: a._id }, { $set: { workflow: "scheduled", scheduledAt: at, updatedAt: t } });
      break;
    }
    case "unpublish":
      await coll.updateOne({ _id: a._id }, { $set: { publish: "Unpublished", workflow: "draft", draft: d, updatedAt: t } });
      await published();
      break;
    case "archive":
      await coll.updateOne({ _id: a._id }, { $set: { publish: "Unpublished", workflow: "archived", draft: d, updatedAt: t } });
      await published();
      break;
    case "restore":
      await coll.updateOne({ _id: a._id }, { $set: { workflow: "draft", updatedAt: t } });
      break;
  }
  await audit(v, `Article ${PAST[action]}`, d.title, { targetType: kind, targetId: id, meta: opts.at ? { at: opts.at } : opts.note ? { note: opts.note } : undefined });
  return getArticleForEdit(v, kind, id);
}

export async function deleteArticle(v: Viewer, kind: ArticleKind, id: string) {
  need(v, "content.publish");
  const coll = await articleColl(kind);
  const a = await coll.findOne({ _id: id24(id) });
  if (!a) throw notFound("Article not found.");
  if (articleLive(a)) throw badRequest("Unpublish the article before deleting it.");
  await coll.deleteOne({ _id: a._id });
  await audit(v, "Article deleted", articleDraft(a, kind).title, { targetType: kind, targetId: id });
  return { deleted: true };
}

// ───────────────────────── Restore a revision (pages, articles, policies, blocks)
export async function restoreRevision(v: Viewer, revisionId: string) {
  need(v, "content.edit");
  const { revisions, sitePages, policies, blocks } = await cols();
  const rev = await revisions.findOne({ _id: id24(revisionId) });
  if (!rev) throw notFound("Revision not found.");
  const t = now();
  if (rev.entityType === "page") {
    const p = await sitePages.findOne({ _id: rev.entityId });
    if (!p) throw notFound("Page not found.");
    const cur = pageDraft(p);
    await snapshot("page", p._id, cur.title, { ...cur }, "before_restore", v);
    const s = rev.snapshot as PageContent;
    await sitePages.updateOne({ _id: p._id }, { $set: { draft: { title: s.title, sections: cleanSections(s.sections, cur.sections), seo: cleanSeo(s.seo) }, workflow: "draft", updatedAt: t, updatedBy: v.user._id } });
  } else if (rev.entityType === "news" || rev.entityType === "story") {
    const kind: ArticleKind = rev.entityType === "news" ? "news" : "stories";
    const coll = await articleColl(kind);
    const a = await coll.findOne({ _id: rev.entityId });
    if (!a) throw notFound("Article not found.");
    const cur = articleDraft(a, kind);
    await snapshot(rev.entityType, a._id, cur.title, { ...cur }, "before_restore", v);
    await coll.updateOne({ _id: a._id }, { $set: { draft: cleanArticle(rev.snapshot as Partial<ArticleDraft>, cur), workflow: "draft", updatedAt: t, updatedBy: v.user._id } });
  } else if (rev.entityType === "policy") {
    const p = await policies.findOne({ _id: rev.entityId });
    if (!p) throw notFound("Policy not found.");
    await snapshot("policy", p._id, p.draft?.title ?? p.title, { ...(p.draft ?? { title: p.title, body: p.body }) }, "before_restore", v);
    const s = rev.snapshot as { title: string; body: string };
    await policies.updateOne({ _id: p._id }, { $set: { draft: { title: cleanText(s.title, 160), body: cleanText(s.body, 60000) }, updatedAt: t, updatedBy: v.user._id } });
  } else if (rev.entityType === "block") {
    need(v, "content.publish", "Restoring a reusable block changes every page using it, so it needs the Publish permission.");
    const b = await blocks.findOne({ _id: rev.entityId });
    if (!b) throw notFound("Block not found.");
    await snapshot("block", b._id, b.name, { section: b.section }, "before_restore", v);
    const restored = cleanSections([(rev.snapshot as { section: Section }).section])[0];
    if (restored) await blocks.updateOne({ _id: b._id }, { $set: { section: restored, updatedAt: t, updatedBy: v.user._id } });
    await published();
  }
  await audit(v, "Revision restored", rev.title, { targetType: rev.entityType, targetId: rev.entityId.toHexString(), meta: { version: rev.version } });
  return { restored: true, entityType: rev.entityType, entityId: rev.entityId.toHexString() };
}

// ───────────────────────── Scheduling & preview
/** Publish everything whose scheduled time has passed. Runs every minute from the job queue. */
export async function publishDue(at = new Date()) {
  const { sitePages } = await cols();
  let count = 0;
  for (const p of await sitePages.find({ workflow: "scheduled", scheduledAt: { $lte: at } }).toArray()) {
    const claimed = await sitePages.findOneAndUpdate({ _id: p._id, workflow: "scheduled" }, { $set: { workflow: "approved" } }, { returnDocument: "after" });
    if (!claimed) continue;
    await goLivePage(claimed, null);
    await audit(null, "Page published (scheduled)", pageDraft(p).title, { targetType: "page", targetId: p._id.toHexString() });
    count++;
  }
  for (const kind of ["news", "stories"] as const) {
    const coll = await articleColl(kind);
    for (const a of await coll.find({ workflow: "scheduled", scheduledAt: { $lte: at } }).toArray()) {
      const claimed = await coll.findOneAndUpdate({ _id: a._id, workflow: "scheduled" }, { $set: { workflow: "approved" } }, { returnDocument: "after" });
      if (!claimed) continue;
      await goLiveArticle(kind, claimed, null);
      await audit(null, "Article published (scheduled)", articleDraft(a, kind).title, { targetType: kind, targetId: a._id.toHexString() });
      count++;
    }
  }
  return { published: count };
}

export function webUrl(path = "/") {
  const base = (process.env.WEB_URL ?? process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path}`;
}

export function previewLink(v: Viewer, kind: "page" | "news" | "story" | "policy", id: string) {
  need(v, "content.view");
  id24(id);
  return { url: webUrl(`/preview/${signPreview(kind, id)}/`), expiresInMinutes: 30 };
}

// ───────────────────────── Navigation
export async function getNavigation(menu: "header" | "footer") {
  const { navigation } = await cols();
  return (await navigation.findOne({ _id: menu }))?.items ?? [];
}

export async function saveNavigation(v: Viewer, menu: "header" | "footer", raw: unknown) {
  need(v, "content.publish", "Menus change the live website, so editing them needs the Publish permission.");
  const list = Array.isArray(raw) ? raw.slice(0, 60) : [];
  const items: NavItem[] = [];
  const ids = new Set<string>();
  for (const r of list) {
    const o = (r && typeof r === "object" ? r : {}) as Record<string, unknown>;
    const id = typeof o.id === "string" && /^[a-z0-9]{4,24}$/.test(o.id) ? o.id : newSectionId();
    const label = cleanText(o.label, 60);
    if (!label || ids.has(id)) continue;
    ids.add(id);
    items.push({
      id, label, label_bn: cleanText(o.label_bn, 60) || undefined, href: cleanHref(o.href) || "#",
      parentId: typeof o.parentId === "string" ? o.parentId : null, description: cleanText(o.description, 120) || undefined, description_bn: cleanText(o.description_bn, 120) || undefined,
    });
  }
  // Only one level of nesting: a child's parent must be a top-level item in the same menu.
  const top = new Set(items.filter((i) => !i.parentId).map((i) => i.id));
  for (const i of items) if (i.parentId && !top.has(i.parentId)) i.parentId = null;
  const { navigation } = await cols();
  await navigation.updateOne({ _id: menu }, { $set: { items, updatedAt: now(), updatedBy: v.user._id } }, { upsert: true });
  await audit(v, `${menu === "header" ? "Header" : "Footer"} menu saved`, `${items.length} links`, { targetType: "navigation", targetId: menu });
  await published();
  return items;
}

// ───────────────────────── Reusable blocks
export async function listBlocks(v: Viewer) {
  need(v, "content.view");
  const { blocks, sitePages } = await cols();
  const rows = await blocks.find({}).sort({ name: 1 }).toArray();
  const pages = await sitePages.find({}, { projection: { slug: 1, title: 1, sections: 1, draft: 1 } }).toArray();
  return rows.map((b) => {
    const id = b._id.toHexString();
    const usedOn = pages.filter((p) => [...p.sections, ...(((p.draft as PageContent | null)?.sections) ?? [])].some((s) => s.type === "block" && s.data.blockId === id)).map((p) => p.title);
    return { id, name: b.name, type: b.section.type, label: sectionDef(b.section.type)?.label ?? b.section.type, section: b.section, usedOn: [...new Set(usedOn)], updatedAt: b.updatedAt.toISOString() };
  });
}

export async function saveBlock(v: Viewer, id: string | null, input: { name: string; section: unknown }) {
  need(v, "content.publish", "Reusable blocks appear on live pages immediately, so editing them needs the Publish permission.");
  const name = cleanText(input.name, 80);
  if (!name) throw badRequest("Name the block.", { name: "Required" });
  const section = cleanSections([input.section])[0];
  if (!section || section.type === "block") throw badRequest("Choose a section type for the block.");
  const { blocks } = await cols();
  const t = now();
  if (id) {
    const b = await blocks.findOne({ _id: id24(id) });
    if (!b) throw notFound("Block not found.");
    await snapshot("block", b._id, b.name, { section: b.section }, "save", v);
    await blocks.updateOne({ _id: b._id }, { $set: { name, section, updatedAt: t, updatedBy: v.user._id } });
  } else {
    const _id = new ObjectId();
    await blocks.insertOne({ _id, name, section, createdAt: t, updatedAt: t, updatedBy: v.user._id });
    id = _id.toHexString();
  }
  await audit(v, "Reusable block saved", name, { targetType: "block", targetId: id });
  await published();
  return { id };
}

export async function deleteBlock(v: Viewer, id: string) {
  need(v, "content.publish");
  const list = await listBlocks(v);
  const b = list.find((x) => x.id === id);
  if (!b) throw notFound("Block not found.");
  if (b.usedOn.length) throw conflict(`This block is used on: ${b.usedOn.join(", ")}. Remove it from those pages first.`);
  const { blocks } = await cols();
  await blocks.deleteOne({ _id: id24(id) });
  await audit(v, "Reusable block deleted", b.name, { targetType: "block", targetId: id });
  return { deleted: true };
}

/** Everything waiting for review, approved or scheduled, oldest first (Admin → Website content → Review queue). */
export async function reviewQueue(v: Viewer) {
  need(v, "content.view");
  const c = await cols();
  const filter = { workflow: { $in: ["in_review", "approved", "scheduled"] } } as const;
  const [pages, news, stories] = await Promise.all([
    c.sitePages.find(filter).toArray(),
    c.news.find(filter as never).toArray(),
    c.stories.find(filter as never).toArray(),
  ]);
  const names = await nameMap([...pages, ...news, ...stories].map((x) => x.reviewRequestedBy));
  const row = (kind: "page" | "news" | "stories", x: { _id: ObjectId; workflow?: Workflow; reviewRequestedBy?: ObjectId | null; reviewRequestedAt?: Date | null; scheduledAt?: Date | null; updatedAt: Date }, title: string) => ({
    kind, id: x._id.toHexString(), title, workflow: x.workflow!, by: x.reviewRequestedBy ? (names.get(x.reviewRequestedBy.toHexString()) ?? "") : "",
    since: (x.reviewRequestedAt ?? x.updatedAt).toISOString(), scheduledAt: x.scheduledAt?.toISOString() ?? null,
  });
  return [
    ...pages.map((p) => row("page", p, pageDraft(p).title)),
    ...news.map((n) => row("news", n, articleDraft(n as ArticleDoc, "news").title)),
    ...stories.map((s) => row("stories", s, articleDraft(s as ArticleDoc, "stories").title)),
  ].sort((a, b) => a.since.localeCompare(b.since));
}

export const reviewCount = async () => {
  const c = await cols();
  const f = { workflow: "in_review" } as never;
  const [a, b, d] = await Promise.all([c.sitePages.countDocuments(f), c.news.countDocuments(f), c.stories.countDocuments(f)]);
  return a + b + d;
};

export { pageLive, pageDraft, articleDraft, articleLive, slugify };

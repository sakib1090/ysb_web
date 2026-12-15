/**
 * Website content API for the Admin Panel: /api/v1/admin/cms/<resource>/...
 * One dispatcher keeps the ~45 endpoints in a single readable table. Every entry goes through route():
 * admin session, permission (any-of), two-factor step-up, same-origin check, body validation and errors.
 * The services check the exact permission again (edit vs publish vs review) and write the audit log.
 * Endpoint list: docs/API.md → "Website content (CMS)".
 */
import { route, notFound } from "@ysb/core/http";
import type { Permission } from "@ysb/core/auth/permissions";
import * as V from "@ysb/core/validators/cms";
import * as cms from "@ysb/core/services/cms";
import * as mod from "@ysb/core/services/cms-modules";

type Handler = ReturnType<typeof route>;
type Entry = [method: string, pattern: string, handler: Handler];

const VIEW: Permission = "content.view";
const EDIT: Permission[] = ["content.edit", "content.publish"];
const REVIEW: Permission[] = ["content.review", "content.publish"];
const MEDIA: Permission[] = ["media.upload", "media.manage"];

const articleKind = (k: string) => {
  if (k !== "news" && k !== "stories") throw notFound();
  return k;
};
const moduleKind = (k: string) => {
  if (!["faqs", "testimonials", "partners", "team", "programmes"].includes(k)) throw notFound();
  return k as "faqs" | "testimonials" | "partners" | "team" | "programmes";
};
const menu = (m: string) => {
  if (m !== "header" && m !== "footer") throw notFound();
  return m;
};

const TABLE: Entry[] = [
  // Review queue
  ["GET", "review-count", route({ permission: VIEW }, async () => ({ count: await cms.reviewCount() }))],
  ["GET", "review", route({ permission: VIEW }, async ({ viewer }) => cms.reviewQueue(viewer!))],

  // Website settings
  ["GET", "settings", route({ permission: ["settings.website", "settings.manage"] }, async ({ viewer }) => ({ settings: await cms.getWebsiteSettings(), canChangeApproval: viewer!.perms.has("settings.manage") }))],
  ["PUT", "settings", route({ permission: ["settings.website", "settings.manage"], body: V.cmsSettings }, async ({ viewer, body }) => ({ settings: await cms.updateWebsiteSettings(viewer!, body as never) }))],

  // Pages
  ["GET", "pages", route({ permission: VIEW }, async ({ viewer }) => cms.listPages(viewer!))],
  ["POST", "pages", route({ permission: EDIT, body: V.cmsPageCreate }, async ({ viewer, body }) => cms.createPage(viewer!, { ...body, slug: body.slug || undefined }))],
  ["GET", "pages/:id", route({ permission: VIEW }, async ({ viewer, params }) => cms.getPageForEdit(viewer!, params.id))],
  ["PUT", "pages/:id", route({ permission: EDIT, body: V.cmsPageSave }, async ({ viewer, params, body }) => cms.savePage(viewer!, params.id, body))],
  ["DELETE", "pages/:id", route({ permission: "content.publish" }, async ({ viewer, params }) => cms.deletePage(viewer!, params.id))],
  ["POST", "pages/:id/action", route({ permission: [...EDIT, ...REVIEW], body: V.cmsAction }, async ({ viewer, params, body }) => cms.pageAction(viewer!, params.id, body.action, body))],
  ["POST", "pages/:id/duplicate", route({ permission: EDIT }, async ({ viewer, params }) => cms.duplicatePage(viewer!, params.id))],
  ["POST", "pages/:id/preview", route({ permission: VIEW }, async ({ viewer, params }) => cms.previewLink(viewer!, "page", params.id))],
  ["GET", "pages/:id/revisions", route({ permission: VIEW }, async ({ viewer, params }) => cms.listRevisions(viewer!, "page", params.id))],

  // News and stories
  ["GET", "articles/:kind", route({ permission: VIEW }, async ({ viewer, params }) => cms.listArticles(viewer!, articleKind(params.kind)))],
  ["POST", "articles/:kind", route({ permission: EDIT, body: V.cmsArticleCreate }, async ({ viewer, params, body }) => cms.createArticle(viewer!, articleKind(params.kind), body))],
  ["GET", "articles/:kind/:id", route({ permission: VIEW }, async ({ viewer, params }) => cms.getArticleForEdit(viewer!, articleKind(params.kind), params.id))],
  ["PUT", "articles/:kind/:id", route({ permission: EDIT, body: V.cmsArticleSave }, async ({ viewer, params, body }) => cms.saveArticle(viewer!, articleKind(params.kind), params.id, body as never))],
  ["DELETE", "articles/:kind/:id", route({ permission: "content.publish" }, async ({ viewer, params }) => cms.deleteArticle(viewer!, articleKind(params.kind), params.id))],
  ["POST", "articles/:kind/:id/action", route({ permission: [...EDIT, ...REVIEW], body: V.cmsAction }, async ({ viewer, params, body }) => cms.articleAction(viewer!, articleKind(params.kind), params.id, body.action, body))],
  ["POST", "articles/:kind/:id/preview", route({ permission: VIEW }, async ({ viewer, params }) => cms.previewLink(viewer!, articleKind(params.kind) === "news" ? "news" : "story", params.id))],
  ["GET", "articles/:kind/:id/revisions", route({ permission: VIEW }, async ({ viewer, params }) => cms.listRevisions(viewer!, articleKind(params.kind) === "news" ? "news" : "story", params.id))],

  // Revisions
  ["POST", "revisions/:id/restore", route({ permission: EDIT }, async ({ viewer, params }) => cms.restoreRevision(viewer!, params.id))],

  // Menus
  ["GET", "navigation/:menu", route({ permission: VIEW }, async ({ params }) => cms.getNavigation(menu(params.menu)))],
  ["PUT", "navigation/:menu", route({ permission: "content.publish", body: V.cmsNavigation }, async ({ viewer, params, body }) => cms.saveNavigation(viewer!, menu(params.menu), body.items))],

  // Reusable blocks
  ["GET", "blocks", route({ permission: VIEW }, async ({ viewer }) => cms.listBlocks(viewer!))],
  ["POST", "blocks", route({ permission: "content.publish", body: V.cmsBlock }, async ({ viewer, body }) => cms.saveBlock(viewer!, null, body))],
  ["PUT", "blocks/:id", route({ permission: "content.publish", body: V.cmsBlock }, async ({ viewer, params, body }) => cms.saveBlock(viewer!, params.id, body))],
  ["DELETE", "blocks/:id", route({ permission: "content.publish" }, async ({ viewer, params }) => cms.deleteBlock(viewer!, params.id))],
  ["GET", "blocks/:id/revisions", route({ permission: VIEW }, async ({ viewer, params }) => cms.listRevisions(viewer!, "block", params.id))],

  // Media library
  ["GET", "media", route({ permission: VIEW }, async ({ viewer, query }) => mod.listMedia(viewer!, { search: query.get("q") ?? undefined, category: query.get("category") ?? undefined, kind: query.get("kind") ?? undefined }))],
  ["POST", "media/upload", route({ permission: MEDIA, body: V.cmsMediaStart, rateLimit: { name: "cms-upload", limit: 60, windowSec: 3600, by: "user" } }, async ({ viewer, body }) => mod.startMediaUpload(viewer!, body))],
  ["POST", "media/finish", route({ permission: MEDIA, body: V.cmsMediaFinish }, async ({ viewer, body }) => mod.finishMediaUpload(viewer!, body))],
  ["GET", "media/:id", route({ permission: VIEW }, async ({ viewer, params }) => mod.mediaDetails(viewer!, params.id))],
  ["PATCH", "media/:id", route({ permission: MEDIA, body: V.cmsMediaUpdate }, async ({ viewer, params, body }) => mod.updateMedia(viewer!, params.id, body))],
  ["DELETE", "media/:id", route({ permission: MEDIA }, async ({ viewer, params }) => mod.deleteMedia(viewer!, params.id))],
  ["POST", "media/:id/replace", route({ permission: MEDIA, body: V.cmsMediaReplace }, async ({ viewer, params, body }) => mod.replaceMedia(viewer!, params.id, body))],

  // Collections
  ["GET", "modules/:kind", route({ permission: VIEW }, async ({ viewer, params }) => mod.listModule(viewer!, moduleKind(params.kind)))],
  ["POST", "modules/:kind", route({ permission: EDIT, body: V.cmsModuleItem }, async ({ viewer, params, body }) => mod.saveModuleItem(viewer!, moduleKind(params.kind), null, body))],
  ["PUT", "modules/:kind/order", route({ permission: "content.publish", body: V.cmsReorder }, async ({ viewer, params, body }) => mod.reorderModule(viewer!, moduleKind(params.kind), body.ids))],
  ["PUT", "modules/:kind/:id", route({ permission: EDIT, body: V.cmsModuleItem }, async ({ viewer, params, body }) => mod.saveModuleItem(viewer!, moduleKind(params.kind), params.id, body))],
  ["DELETE", "modules/:kind/:id", route({ permission: "content.publish" }, async ({ viewer, params }) => mod.deleteModuleItem(viewer!, moduleKind(params.kind), params.id))],

  // Announcements
  ["GET", "announcements", route({ permission: VIEW }, async ({ viewer }) => mod.listAnnouncements(viewer!))],
  ["POST", "announcements", route({ permission: EDIT, body: V.cmsAnnouncement }, async ({ viewer, body }) => mod.saveAnnouncement(viewer!, null, body))],
  ["PUT", "announcements/:id", route({ permission: EDIT, body: V.cmsAnnouncement }, async ({ viewer, params, body }) => mod.saveAnnouncement(viewer!, params.id, body))],
  ["DELETE", "announcements/:id", route({ permission: "content.publish" }, async ({ viewer, params }) => mod.deleteAnnouncement(viewer!, params.id))],

  // Policies
  ["GET", "policies", route({ permission: VIEW }, async ({ viewer }) => mod.listPolicies(viewer!))],
  ["PUT", "policies/:id", route({ permission: EDIT, body: V.cmsPolicyDraft }, async ({ viewer, params, body }) => mod.savePolicyDraft(viewer!, params.id, body))],
  ["POST", "policies/:id/publish", route({ permission: "content.publish", body: V.cmsPolicyPublish }, async ({ viewer, params, body }) => mod.publishPolicy(viewer!, params.id, body))],
  ["POST", "policies/:id/preview", route({ permission: VIEW }, async ({ viewer, params }) => cms.previewLink(viewer!, "policy", params.id))],
  ["GET", "policies/:id/revisions", route({ permission: VIEW }, async ({ viewer, params }) => cms.listRevisions(viewer!, "policy", params.id))],
];

const COMPILED = TABLE.map(([method, pattern, handler]) => ({ method, parts: pattern.split("/"), handler }));

function find(method: string, path: string[]) {
  let allowed = false;
  for (const e of COMPILED) {
    if (e.parts.length !== path.length) continue;
    const params: Record<string, string> = {};
    const ok = e.parts.every((p, i) => (p.startsWith(":") ? ((params[p.slice(1)] = path[i]), /^[A-Za-z0-9_-]{1,40}$/.test(path[i])) : p === path[i]));
    if (!ok) continue;
    allowed = true;
    if (e.method === method) return { handler: e.handler, params };
  }
  return { allowed };
}

async function dispatch(req: Request, segment: { params: Promise<{ path?: string[] }> }) {
  const path = ((await segment.params).path ?? []).filter(Boolean);
  const m = find(req.method, path);
  if ("handler" in m && m.handler) return m.handler(req, { params: Promise.resolve(m.params) });
  const status = m.allowed ? 405 : 404;
  return Response.json({ ok: false, error: { code: status === 405 ? "method_not_allowed" : "not_found", message: status === 405 ? "Method not allowed." : "Not found." } }, { status });
}

export { dispatch as GET, dispatch as POST, dispatch as PUT, dispatch as PATCH, dispatch as DELETE };

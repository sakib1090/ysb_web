import { z } from "zod";

/**
 * Request shapes for the CMS API (apps/admin → /api/v1/admin/cms/...). These check structure and size only;
 * the services in services/cms*.ts clean every value again against the section registry (cms/sanitize.ts).
 */
const id24 = z.string().regex(/^[a-f0-9]{24}$/);
const slug = z.string().trim().toLowerCase().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lower-case letters, numbers and hyphens.");
const anyJson = z.unknown();

export const cmsPageCreate = z.object({ title: z.string().trim().min(2, "Add a page title.").max(160), slug: slug.optional().or(z.literal("")), template: z.enum(["blank", "information", "programme", "campaign"]).default("blank") });
export const cmsPageSave = z.object({ title: z.string().max(160).optional(), slug: slug.optional(), sections: z.array(anyJson).max(60).optional(), seo: z.record(z.string(), anyJson).optional() });
export const cmsAction = z.object({
  action: z.enum(["submit", "approve", "return", "publish", "schedule", "unpublish", "archive", "restore"]),
  note: z.string().max(1000).optional(),
  at: z.string().max(40).optional(),
});
export const cmsArticleCreate = z.object({ title: z.string().trim().min(2, "Add a title.").max(200) });
export const cmsArticleSave = z.object({
  title: z.string().max(200).optional(), slug: slug.optional(), category: z.string().max(60).optional(), author: z.string().max(80).optional(), excerpt: z.string().max(300).optional(),
  bodyMd: z.string().max(60000).optional(), coverMediaId: id24.nullable().optional(), featured: z.boolean().optional(),
  seoTitle: z.string().max(70).optional(), seoDescription: z.string().max(170).optional(), canonical: z.string().max(300).optional(), noindex: z.boolean().optional(),
});
export const cmsNavigation = z.object({ items: z.array(z.record(z.string(), anyJson)).max(60) });
export const cmsBlock = z.object({ name: z.string().trim().min(1, "Name the block.").max(80), section: z.record(z.string(), anyJson) });
export const cmsMediaStart = z.object({ name: z.string().min(1).max(200), type: z.string().max(100), size: z.number().int().positive() });
export const cmsMediaFinish = z.object({ fileId: id24, alt: z.string().max(200).default(""), caption: z.string().max(300).optional(), category: z.string().max(60).optional(), width: z.number().int().positive().max(20000).optional(), height: z.number().int().positive().max(20000).optional() });
export const cmsMediaUpdate = z.object({ alt: z.string().max(200).optional(), caption: z.string().max(300).optional(), category: z.string().max(60).optional() });
export const cmsMediaReplace = z.object({ fileId: id24, width: z.number().int().positive().max(20000).optional(), height: z.number().int().positive().max(20000).optional() });
export const cmsModuleItem = z.record(z.string(), anyJson).and(z.object({ publish: z.enum(["Published", "Draft"]).optional(), consent: z.object({ recorded: z.boolean().optional(), note: z.string().max(300).optional() }).optional() }));
export const cmsReorder = z.object({ ids: z.array(id24).max(500) });
export const cmsAnnouncement = z.object({
  text: z.string().trim().min(1, "Write the announcement.").max(200), text_bn: z.string().max(200).optional(), linkLabel: z.string().max(40).optional(), href: z.string().max(500).optional(),
  tone: z.enum(["brand", "info", "warning"]).optional(), startsAt: z.string().max(40).nullable().optional(), endsAt: z.string().max(40).nullable().optional(), publish: z.enum(["Published", "Draft"]).optional(), notifyMembers: z.boolean().optional(),
});
export const cmsPolicyDraft = z.object({ title: z.string().max(160).optional(), body: z.string().max(60000).optional() });
export const cmsPolicyPublish = z.object({ legalReviewed: z.boolean().optional() });
export const cmsSettings = z.object({
  siteName: z.string().max(80), tagline: z.string().max(120), headerCtaLabel: z.string().max(30), headerCtaHref: z.string().max(500), footerTagline: z.string().max(300), footerNote: z.string().max(300),
  contactEmail: z.string().max(120), contactPhone: z.string().max(40), address: z.string().max(200), seoTitleTemplate: z.string().max(80), seoDescription: z.string().max(170), seoShareImage: z.string().max(24),
  brandColor: z.string().max(7), font: z.enum(["inter", "system", "hind"]), social: z.record(z.string(), z.string().max(200)),
  blockIndexing: z.boolean(), languageSwitch: z.boolean(), maintenance: z.boolean(), maintenanceMessage: z.string().max(300), requireApproval: z.boolean(),
}).partial();

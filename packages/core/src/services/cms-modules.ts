import "server-only";
import { ObjectId, type Collection, type Document } from "mongodb";
import { todayISO } from "@ysb/shared";
import { cols } from "../db/collections";
import type { FileDoc, MediaDoc, PolicyDoc } from "../db/types";
import type { Viewer } from "../auth/session";
import { badRequest, conflict, forbidden, notFound } from "../http";
import { cleanHref, cleanText } from "../cms/sanitize";
import { completeUpload, createUpload } from "./files";
import { deleteObject, storageConfigured } from "../files/storage";
import { audit, bumpContentVersion, notify } from "./platform";
import { invalidateCatalog } from "./catalog";
import { enqueue } from "../jobs/queue";

/**
 * CMS modules: media library, FAQs, testimonials, partners, team, programmes, announcements and policies.
 * Rules shared by every module: drafts can be edited with `content.edit`; anything already published (and
 * publishing itself) needs `content.publish`. Every change is audit-logged and refreshes the website cache.
 */
const now = () => new Date();
const id24 = (v: string) => {
  if (!/^[a-f0-9]{24}$/.test(v)) throw notFound("Not found.");
  return new ObjectId(v);
};
const need = (v: Viewer, p: Parameters<Viewer["perms"]["has"]>[0], msg?: string) => {
  if (!v.perms.has(p)) throw forbidden(msg);
};
const mediaRef = (v: unknown) => (typeof v === "string" && /^[a-f0-9]{24}$/.test(v) ? v : null);
async function changed() {
  invalidateCatalog();
  await bumpContentVersion();
}

// ───────────────────────── Media library
export const mediaUrl = (fileId: ObjectId | string) => `/api/v1/files/${typeof fileId === "string" ? fileId : fileId.toHexString()}/`;

function mediaOut(m: MediaDoc, names: Map<string, string> = new Map()) {
  return {
    id: m._id.toHexString(),
    url: mediaUrl(m.fileId),
    kind: m.kind,
    name: m.name,
    alt: m.alt,
    caption: m.caption ?? "",
    category: m.category ?? "",
    width: m.width ?? null,
    height: m.height ?? null,
    size: m.size,
    type: m.type,
    uploadedBy: names.get(m.uploadedBy.toHexString()) ?? "",
    uploadedById: m.uploadedBy.toHexString(),
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  };
}

export async function listMedia(v: Viewer, q: { search?: string; category?: string; kind?: string } = {}) {
  need(v, "content.view");
  const { media, users } = await cols();
  const filter: Document = { deletedAt: null };
  if (q.kind === "image" || q.kind === "document") filter.kind = q.kind;
  if (q.category) filter.category = q.category;
  if (q.search) {
    const rx = new RegExp(q.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").slice(0, 60), "i");
    filter.$or = [{ name: rx }, { alt: rx }, { caption: rx }];
  }
  const rows = await media.find(filter).sort({ createdAt: -1 }).limit(500).toArray();
  const people = await users.find({ _id: { $in: [...new Set(rows.map((r) => r.uploadedBy.toHexString()))].map((x) => new ObjectId(x)) } }, { projection: { name: 1 } }).toArray();
  const names = new Map(people.map((p) => [p._id.toHexString(), p.name]));
  const categories = (await media.distinct("category", { deletedAt: null })).filter(Boolean) as string[];
  return { items: rows.map((r) => mediaOut(r, names)), categories: categories.sort() };
}

/** Step 1 of an upload: a signed URL for the browser (the bytes never pass through our server). */
export async function startMediaUpload(v: Viewer, input: { name: string; type: string; size: number }) {
  need(v, "media.upload");
  const purpose = input.type === "application/pdf" ? "cms_document" : "cms_image";
  return createUpload(v, { purpose, name: input.name, type: input.type, size: input.size });
}

/** Step 2: check the stored file and add it to the library (images need alt text). */
export async function finishMediaUpload(v: Viewer, input: { fileId: string; alt: string; caption?: string; category?: string; width?: number; height?: number }) {
  need(v, "media.upload");
  const file = await completeUpload(v, id24(input.fileId));
  const kind = file.type === "application/pdf" ? "document" : "image";
  const alt = cleanText(input.alt, 200);
  if (kind === "image" && !alt) throw badRequest("Describe the image (alt text) so screen-reader users know what it shows.", { alt: "Required" });
  const { media } = await cols();
  const t = now();
  const doc: MediaDoc = {
    _id: new ObjectId(), fileId: new ObjectId(file.id), kind, name: file.name, alt, caption: cleanText(input.caption, 300), category: cleanText(input.category, 60),
    width: Number.isFinite(input.width) ? Math.round(input.width!) : null, height: Number.isFinite(input.height) ? Math.round(input.height!) : null,
    size: file.size ?? 0, type: file.type, uploadedBy: v.user._id, previousFileIds: [], deletedAt: null, createdAt: t, updatedAt: t,
  };
  await media.insertOne(doc);
  await audit(v, "Media uploaded", doc.name, { targetType: "media", targetId: doc._id.toHexString() });
  return mediaOut(doc, new Map([[v.user._id.toHexString(), v.user.name]]));
}

async function editableMedia(v: Viewer, id: string) {
  const { media } = await cols();
  const m = await media.findOne({ _id: id24(id), deletedAt: null });
  if (!m) throw notFound("File not found.");
  if (!m.uploadedBy.equals(v.user._id)) need(v, "media.manage", "You can only change files you uploaded.");
  else need(v, "media.upload");
  return m;
}

export async function updateMedia(v: Viewer, id: string, input: { alt?: string; caption?: string; category?: string }) {
  const m = await editableMedia(v, id);
  const set: Partial<MediaDoc> = { updatedAt: now() };
  if (input.alt !== undefined) {
    set.alt = cleanText(input.alt, 200);
    if (m.kind === "image" && !set.alt) throw badRequest("Images need alt text.", { alt: "Required" });
  }
  if (input.caption !== undefined) set.caption = cleanText(input.caption, 300);
  if (input.category !== undefined) set.category = cleanText(input.category, 60);
  const { media } = await cols();
  await media.updateOne({ _id: m._id }, { $set: set });
  await audit(v, "Media details changed", m.name, { targetType: "media", targetId: id });
  await changed();
  return { updated: true };
}

/** Replace a file: every page, article and setting that uses this media item shows the new file. */
export async function replaceMedia(v: Viewer, id: string, input: { fileId: string; width?: number; height?: number }) {
  const m = await editableMedia(v, id);
  const file = await completeUpload(v, id24(input.fileId));
  const kind = file.type === "application/pdf" ? "document" : "image";
  if (kind !== m.kind) throw badRequest(m.kind === "image" ? "Replace an image with another image." : "Replace a document with another PDF.");
  const { media } = await cols();
  await media.updateOne(
    { _id: m._id },
    { $set: { fileId: new ObjectId(file.id), name: file.name, size: file.size ?? 0, type: file.type, width: input.width ?? null, height: input.height ?? null, updatedAt: now() }, $push: { previousFileIds: m.fileId } },
  );
  await audit(v, "Media replaced", `${m.name} → ${file.name}`, { targetType: "media", targetId: id });
  await changed();
  return { replaced: true };
}

/** Where a media item is used (pages live and draft, blocks, articles, people, partners, settings). */
export async function mediaUsage(id: string) {
  const c = await cols();
  const has = (x: unknown) => JSON.stringify(x ?? null).includes(`"${id}"`);
  const out: string[] = [];
  for (const p of await c.sitePages.find({}, { projection: { title: 1, sections: 1, draft: 1, seo: 1 } }).toArray()) if (has(p.sections) || has(p.draft) || has(p.seo)) out.push(`Page: ${p.title}`);
  for (const b of await c.blocks.find({}).toArray()) if (has(b.section)) out.push(`Block: ${b.name}`);
  for (const n of await c.news.find({ $or: [{ coverMediaId: id }, { "draft.coverMediaId": id }] } as never, { projection: { title: 1 } }).toArray()) out.push(`News: ${n.title}`);
  for (const s of await c.stories.find({ $or: [{ coverMediaId: id }, { "draft.coverMediaId": id }] } as never, { projection: { title: 1 } }).toArray()) out.push(`Story: ${s.title}`);
  for (const t of await c.team.find({ photoMediaId: id }).toArray()) out.push(`Team: ${t.name}`);
  for (const t of await c.testimonials.find({ photoMediaId: id }).toArray()) out.push(`Testimonial: ${t.name}`);
  for (const p of await c.partners.find({ logoMediaId: id }).toArray()) out.push(`Partner: ${p.name}`);
  const site = await c.settings.findOne({ _id: "website" });
  if (has(site?.value)) out.push("Website settings");
  return out;
}

export async function deleteMedia(v: Viewer, id: string) {
  const m = await editableMedia(v, id);
  const used = await mediaUsage(id);
  if (used.length) throw conflict(`This file is in use: ${used.slice(0, 6).join("; ")}. Remove it there or use Replace instead.`);
  const { media, files } = await cols();
  const fileIds = [m.fileId, ...(m.previousFileIds ?? [])];
  const stored = await files.find({ _id: { $in: fileIds } }).toArray();
  for (const f of stored as FileDoc[]) if (storageConfigured()) await deleteObject(f.storageKey).catch(() => undefined);
  await files.updateMany({ _id: { $in: fileIds } }, { $set: { status: "deleted", deletedAt: now() } });
  await media.updateOne({ _id: m._id }, { $set: { deletedAt: now() } });
  await audit(v, "Media deleted", m.name, { targetType: "media", targetId: id });
  return { deleted: true };
}

export async function mediaDetails(v: Viewer, id: string) {
  need(v, "content.view");
  const { media } = await cols();
  const m = await media.findOne({ _id: id24(id), deletedAt: null });
  if (!m) throw notFound("File not found.");
  return { ...mediaOut(m), usedOn: await mediaUsage(id) };
}

// ───────────────────────── Simple modules (FAQs, testimonials, partners, team, programmes)
type ModuleKind = "faqs" | "testimonials" | "partners" | "team" | "programmes";
type Field = { key: string; max?: number; kind?: "text" | "href" | "media" | "enum" | "bool"; values?: string[]; required?: boolean };
const FIELDS: Record<ModuleKind, Field[]> = {
  faqs: [{ key: "question", max: 200, required: true }, { key: "question_bn", max: 200 }, { key: "answer", max: 4000, required: true }, { key: "answer_bn", max: 4000 }, { key: "category", max: 60 }],
  testimonials: [{ key: "quote", max: 600, required: true }, { key: "quote_bn", max: 600 }, { key: "name", max: 80, required: true }, { key: "role", max: 80 }, { key: "organisation", max: 100 }, { key: "photoMediaId", kind: "media" }],
  partners: [{ key: "name", max: 100, required: true }, { key: "type", kind: "enum", values: ["University", "Corporate", "Government", "NGO", "Incubator", "International", "Sponsor", "Media"] }, { key: "description", max: 300 }, { key: "logoMediaId", kind: "media" }, { key: "website", kind: "href" }],
  team: [{ key: "name", max: 80, required: true }, { key: "role", max: 100, required: true }, { key: "role_bn", max: 100 }, { key: "group", kind: "enum", values: ["leadership", "team", "advisory"] }, { key: "bio", max: 600 }, { key: "photoMediaId", kind: "media" }],
  programmes: [{ key: "name", max: 100, required: true }, { key: "name_bn", max: 100 }, { key: "audience", max: 60 }, { key: "summary", max: 400, required: true }, { key: "summary_bn", max: 400 }, { key: "icon", max: 40 }, { key: "tag", max: 30 }, { key: "ctaLabel", max: 40 }, { key: "href", kind: "href" }],
};
const LABEL: Record<ModuleKind, string> = { faqs: "FAQ", testimonials: "Testimonial", partners: "Partner", team: "Team member", programmes: "Programme" };

const moduleColl = async (kind: ModuleKind) => (await cols())[kind] as unknown as Collection<Document>;

function cleanModule(kind: ModuleKind, input: Record<string, unknown>, partial: boolean) {
  const out: Record<string, unknown> = {};
  for (const f of FIELDS[kind]) {
    if (partial && !(f.key in input)) continue;
    const raw = input[f.key];
    let val: unknown;
    if (f.kind === "href") val = cleanHref(raw);
    else if (f.kind === "media") val = mediaRef(raw);
    else if (f.kind === "enum") val = f.values!.includes(String(raw)) ? String(raw) : f.values![0];
    else val = cleanText(raw, f.max ?? 200);
    if (f.required && !val) throw badRequest(`${f.key} is required.`, { [f.key]: "Required" });
    out[f.key] = val;
  }
  return out;
}

export async function listModule(v: Viewer, kind: ModuleKind) {
  need(v, "content.view");
  const coll = await moduleColl(kind);
  const rows = await coll.find({}).sort({ order: 1, createdAt: 1 }).toArray();
  return rows.map(({ _id, updatedBy: _u, createdAt, updatedAt, consent, ...rest }) => ({
    id: (_id as ObjectId).toHexString(),
    ...rest,
    ...(kind === "testimonials" ? { consent: { recorded: !!consent?.recorded, note: consent?.note ?? "", at: consent?.at ? (consent.at as Date).toISOString() : null } } : {}),
    createdAt: (createdAt as Date).toISOString(),
    updatedAt: (updatedAt as Date).toISOString(),
  }));
}

export async function saveModuleItem(v: Viewer, kind: ModuleKind, id: string | null, input: Record<string, unknown> & { publish?: "Published" | "Draft"; consent?: { recorded?: boolean; note?: string } }) {
  need(v, "content.edit");
  const coll = await moduleColl(kind);
  const t = now();
  const existing = id ? await coll.findOne({ _id: id24(id) }) : null;
  if (id && !existing) throw notFound(`${LABEL[kind]} not found.`);
  // Changing something live, or making it live, needs the Publish permission.
  const goingLive = input.publish === "Published" || existing?.publish === "Published";
  if (goingLive) need(v, "content.publish", "Changing published content needs the Publish permission.");
  const data = cleanModule(kind, input, !!existing);
  const set: Record<string, unknown> = { ...data, updatedAt: t, updatedBy: v.user._id };
  if (input.publish === "Published" || input.publish === "Draft") set.publish = input.publish;
  if (kind === "testimonials") {
    const consent = input.consent ?? (existing?.consent as Record<string, unknown> | undefined) ?? { recorded: false };
    set.consent = { recorded: !!consent.recorded, note: cleanText(consent.note, 300), at: consent.recorded ? ((existing?.consent as { at?: Date } | undefined)?.at ?? t) : null, by: consent.recorded ? v.user._id : null };
    const publish = (set.publish ?? existing?.publish) as string | undefined;
    if (publish === "Published" && !(set.consent as { recorded: boolean }).recorded) throw badRequest("Record the person's consent before publishing their testimonial.", { consent: "Consent required" });
  }
  if (existing) await coll.updateOne({ _id: existing._id }, { $set: set });
  else {
    const order = ((await coll.find({}).sort({ order: -1 }).limit(1).next())?.order as number | undefined) ?? 0;
    const _id = new ObjectId();
    await coll.insertOne({ _id, ...set, publish: set.publish ?? "Draft", order: order + 1, createdAt: t } as Document);
    id = _id.toHexString();
  }
  const name = String(data.question ?? data.name ?? data.quote ?? existing?.name ?? existing?.question ?? "");
  await audit(v, `${LABEL[kind]} ${existing ? "updated" : "created"}${set.publish ? ` (${set.publish})` : ""}`, name.slice(0, 120), { targetType: kind, targetId: id! });
  await changed();
  return { id };
}

export async function reorderModule(v: Viewer, kind: ModuleKind, ids: string[]) {
  need(v, "content.publish", "Reordering changes the live website, so it needs the Publish permission.");
  const coll = await moduleColl(kind);
  await Promise.all(ids.slice(0, 500).map((id, i) => coll.updateOne({ _id: id24(id) }, { $set: { order: i + 1, updatedAt: now() } })));
  await audit(v, `${LABEL[kind]}s reordered`, `${ids.length} items`, { targetType: kind });
  await changed();
  return { reordered: true };
}

export async function deleteModuleItem(v: Viewer, kind: ModuleKind, id: string) {
  need(v, "content.publish");
  const coll = await moduleColl(kind);
  const d = await coll.findOneAndDelete({ _id: id24(id) });
  if (!d) throw notFound(`${LABEL[kind]} not found.`);
  await audit(v, `${LABEL[kind]} deleted`, String(d.name ?? d.question ?? "").slice(0, 120), { targetType: kind, targetId: id });
  await changed();
  return { deleted: true };
}

// ───────────────────────── Announcements (the bar above the header)
export async function listAnnouncements(v: Viewer) {
  need(v, "content.view");
  const { announcements } = await cols();
  const rows = await announcements.find({}).sort({ createdAt: -1 }).limit(100).toArray();
  return rows.map((a) => ({
    id: a._id.toHexString(), text: a.text, text_bn: a.text_bn ?? "", linkLabel: a.linkLabel ?? "", href: a.href ?? "", tone: a.tone, publish: a.publish,
    startsAt: a.startsAt?.toISOString() ?? null, endsAt: a.endsAt?.toISOString() ?? null, notifiedAt: a.notifiedAt?.toISOString() ?? null,
    live: a.publish === "Published" && (!a.startsAt || a.startsAt <= new Date()) && (!a.endsAt || a.endsAt > new Date()),
  }));
}

export async function saveAnnouncement(v: Viewer, id: string | null, input: { text: string; text_bn?: string; linkLabel?: string; href?: string; tone?: string; startsAt?: string | null; endsAt?: string | null; publish?: "Published" | "Draft"; notifyMembers?: boolean }) {
  need(v, "content.edit");
  const { announcements } = await cols();
  const existing = id ? await announcements.findOne({ _id: id24(id) }) : null;
  if (id && !existing) throw notFound("Announcement not found.");
  if (input.publish === "Published" || existing?.publish === "Published") need(v, "content.publish", "Publishing announcements needs the Publish permission.");
  const text = cleanText(input.text, 200);
  if (!text) throw badRequest("Write the announcement.", { text: "Required" });
  const date = (x?: string | null) => {
    if (!x) return null;
    const d = new Date(x);
    if (Number.isNaN(d.getTime())) throw badRequest("Invalid date.");
    return d;
  };
  const startsAt = date(input.startsAt);
  const endsAt = date(input.endsAt);
  if (startsAt && endsAt && endsAt <= startsAt) throw badRequest("The end must be after the start.", { endsAt: "Before start" });
  const t = now();
  const set = {
    text, text_bn: cleanText(input.text_bn, 200), linkLabel: cleanText(input.linkLabel, 40), href: cleanHref(input.href), tone: (["brand", "info", "warning"].includes(String(input.tone)) ? input.tone : "brand") as "brand" | "info" | "warning",
    startsAt, endsAt, publish: input.publish ?? existing?.publish ?? "Draft", updatedAt: t, updatedBy: v.user._id,
  };
  let oid: ObjectId;
  if (existing) {
    oid = existing._id;
    await announcements.updateOne({ _id: oid }, { $set: set });
  } else {
    oid = new ObjectId();
    await announcements.insertOne({ _id: oid, ...set, notifiedAt: null, createdAt: t });
  }
  // Optional: notify all active members once, in-app (and on phones), when an announcement is published.
  // Sent by a background job so the editor isn't kept waiting; notifiedAt is set first so it's never sent twice.
  if (input.notifyMembers && set.publish === "Published" && !existing?.notifiedAt) {
    await announcements.updateOne({ _id: oid }, { $set: { notifiedAt: t } });
    await enqueue("announcement.notify", { announcementId: oid.toHexString() }, { dedupeKey: `announcement:${oid.toHexString()}` });
  }
  await audit(v, `Announcement ${existing ? "updated" : "created"} (${set.publish})`, text, { targetType: "announcement", targetId: oid.toHexString() });
  await changed();
  return { id: oid.toHexString() };
}

/** Background job: one in-app (and phone) notification per active member, in batches. */
export async function notifyAnnouncement(id: string) {
  const { announcements, users } = await cols();
  const a = await announcements.findOne({ _id: id24(id) });
  if (!a || a.publish !== "Published") return;
  const cursor = users.find({ status: "Active", deletedAt: { $in: [null, undefined] } }, { projection: { _id: 1 } }).batchSize(500);
  for await (const u of cursor) await notify(u._id, { kind: "announcement", title: a.text, body: a.linkLabel || "", href: a.href || "/" });
}

export async function deleteAnnouncement(v: Viewer, id: string) {
  need(v, "content.publish");
  const { announcements } = await cols();
  const d = await announcements.findOneAndDelete({ _id: id24(id) });
  if (!d) throw notFound("Announcement not found.");
  await audit(v, "Announcement deleted", d.text, { targetType: "announcement", targetId: id });
  await changed();
  return { deleted: true };
}

// ───────────────────────── Policies (versioned)
function policyOut(p: PolicyDoc) {
  return {
    id: p._id.toHexString(), slug: p.slug, title: p.draft?.title ?? p.title, body: p.draft?.body ?? p.body, liveTitle: p.title, version: p.version,
    effectiveDate: p.effectiveDate ?? null, publish: p.publish, pendingChanges: !!p.draft, legalReviewed: p.legalReviewed, updatedAt: p.updatedAt.toISOString(),
  };
}

export async function listPolicies(v: Viewer) {
  need(v, "content.view");
  const { policies } = await cols();
  return (await policies.find({}).sort({ slug: 1 }).toArray()).map(policyOut);
}

export async function savePolicyDraft(v: Viewer, id: string, input: { title?: string; body?: string }) {
  need(v, "content.edit");
  const { policies } = await cols();
  const p = await policies.findOne({ _id: id24(id) });
  if (!p) throw notFound("Policy not found.");
  const cur = p.draft ?? { title: p.title, body: p.body };
  const draft = { title: input.title !== undefined ? cleanText(input.title, 160) || cur.title : cur.title, body: input.body !== undefined ? cleanText(input.body, 60000) : cur.body };
  await policies.updateOne({ _id: p._id }, { $set: { draft, updatedAt: now(), updatedBy: v.user._id } });
  await audit(v, "Policy draft saved", draft.title, { targetType: "policy", targetId: id });
  return policyOut({ ...p, draft });
}

export async function publishPolicy(v: Viewer, id: string, input: { legalReviewed?: boolean }) {
  need(v, "content.publish");
  const { policies, revisions } = await cols();
  const p = await policies.findOne({ _id: id24(id) });
  if (!p) throw notFound("Policy not found.");
  const d = p.draft ?? { title: p.title, body: p.body };
  if (!d.body.trim()) throw badRequest("A policy can't be published empty.");
  if (!p.draft && p.publish === "Published" && input.legalReviewed === undefined) throw badRequest("There are no changes to publish.");
  const version = p.version + 1;
  const last = await revisions.find({ entityType: "policy", entityId: p._id }).sort({ version: -1 }).limit(1).next();
  await revisions.insertOne({ _id: new ObjectId(), entityType: "policy", entityId: p._id, version: (last?.version ?? 0) + 1, title: d.title, snapshot: { ...d, effectiveDate: todayISO(), policyVersion: version }, reason: "publish", by: v.user._id, byName: v.user.name, at: now() });
  await policies.updateOne({ _id: p._id }, { $set: { title: d.title, body: d.body, draft: null, version, effectiveDate: todayISO(), publish: "Published", legalReviewed: input.legalReviewed ?? p.legalReviewed, updatedAt: now(), updatedBy: v.user._id } });
  await audit(v, `Policy published (version ${version})`, d.title, { targetType: "policy", targetId: id });
  await changed();
  return { version };
}

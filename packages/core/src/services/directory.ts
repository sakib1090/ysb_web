import "server-only";
import { ObjectId, type Document } from "mongodb";
import { districts } from "@ysb/shared";
import { cols } from "../db/collections";
import { notFound } from "../http";
import { businessOut, eventOut, founderOut, mentorOut, opportunityOut } from "./serialize";
import { getCatalog } from "./catalog";

/**
 * Server-side, paginated directory queries (used by the mobile app and any client that needs
 * more than the public catalog). Uses the text and compound indexes from db/schema.ts.
 */
type Kind = "founders" | "businesses" | "mentors" | "events" | "opportunities";
const MAX = 50;

function paging(q: URLSearchParams) {
  const limit = Math.min(MAX, Math.max(1, Number(q.get("limit") ?? 20) || 20));
  const page = Math.max(1, Number(q.get("page") ?? 1) || 1);
  return { limit, skip: (page - 1) * limit, page };
}
function locationFilter(q: URLSearchParams): Document {
  const district = q.get("district");
  const division = q.get("division");
  if (district) return { districtId: district };
  if (division) return { districtId: { $in: districts.filter((d) => d.divisionId === division).map((d) => d.id) } };
  return {};
}
const text = (q: URLSearchParams) => {
  const s = q.get("q")?.trim().slice(0, 100);
  return s ? { $text: { $search: s } } : {};
};

export async function listDirectory(kind: Kind, q: URLSearchParams, member: boolean) {
  const c = await cols();
  const { limit, skip, page } = paging(q);
  const visible = member ? ["public", "members"] : ["public"];
  if (kind === "founders") {
    const match: Document = { ...text(q), ...locationFilter(q) };
    if (q.get("type")) match.founderType = q.get("type");
    if (q.get("verified") === "1") match.verification = "verified";
    const pipeline: Document[] = [
      { $match: match },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "u", pipeline: [{ $project: { status: 1, privacy: 1 } }] } },
      { $match: { "u.status": "Active", "u.privacy.profile": { $in: visible } } },
      { $sort: q.get("sort") === "az" ? { name: 1 } : { joined: -1 } },
      { $facet: { items: [{ $skip: skip }, { $limit: limit }], total: [{ $count: "n" }] } },
    ];
    const [r] = await c.founders.aggregate<{ items: (Document & { u: { privacy: { education?: boolean; businesses?: boolean } }[] })[]; total: { n: number }[] }>(pipeline).toArray();
    const ids = r.items.map((f) => f._id as ObjectId);
    const bs = await c.businesses.find({ founderIds: { $in: ids }, deletedAt: { $in: [null, undefined] } }, { projection: { founderIds: 1 } }).toArray();
    return {
      page, limit, total: r.total[0]?.n ?? 0,
      items: r.items.map((f) =>
        founderOut(f as never, bs.filter((b) => b.founderIds.some((x) => x.equals(f._id))).map((b) => b._id.toHexString()), { showEducation: f.u[0]?.privacy?.education !== false, showBusinesses: f.u[0]?.privacy?.businesses !== false }),
      ),
    };
  }
  if (kind === "businesses") {
    const match: Document = { deletedAt: { $in: [null, undefined] }, ...text(q), ...locationFilter(q) };
    for (const k of ["category", "stage", "model"]) if (q.get(k)) match[k] = q.get(k);
    if (q.get("verified") === "1") match.verification = "verified";
    const sort: Document = q.get("sort") === "az" ? { name: 1 } : q.get("sort") === "newest" ? { createdAt: -1 } : { featured: -1, createdAt: 1 };
    const [items, total] = await Promise.all([c.businesses.find(match).sort(sort).skip(skip).limit(limit).toArray(), c.businesses.countDocuments(match)]);
    return { page, limit, total, items: items.map(businessOut) };
  }
  if (kind === "mentors") {
    const match: Document = { ...text(q), ...locationFilter(q) };
    if (q.get("expertise")) match.expertise = q.get("expertise");
    if (q.get("availability")) match.availability = q.get("availability");
    if (q.get("stage")) match.preferredStages = q.get("stage");
    // Only mentors whose account is active (suspended or deleted accounts are hidden, as in the catalog).
    const pipeline: Document[] = [
      { $match: match },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "u", pipeline: [{ $project: { status: 1, deletedAt: 1 } }] } },
      { $match: { "u.status": "Active", "u.deletedAt": { $in: [null, undefined] } } },
      { $project: { u: 0 } },
      { $sort: { createdAt: 1 } },
      { $facet: { items: [{ $skip: skip }, { $limit: limit }], total: [{ $count: "n" }] } },
    ];
    const [r] = await c.mentors.aggregate<{ items: Document[]; total: { n: number }[] }>(pipeline).toArray();
    return { page, limit, total: r.total[0]?.n ?? 0, items: r.items.map((m) => mentorOut(m as never, 0)) };
  }
  if (kind === "events") {
    const today = new Date().toISOString().slice(0, 10);
    const match: Document = { status: "Published", ...text(q), ...locationFilter(q) };
    if (q.get("type")) match.type = q.get("type");
    if (q.get("mode")) match.mode = q.get("mode");
    const past = q.get("when") === "past";
    match.date = past ? { $lt: today } : { $gte: today };
    const [items, total] = await Promise.all([c.events.find(match).sort({ date: past ? -1 : 1 }).skip(skip).limit(limit).toArray(), c.events.countDocuments(match)]);
    return { page, limit, total, items: items.map((e) => eventOut(e, e.liveRegistered ?? 0)) };
  }
  const match: Document = { publish: "Published", ...text(q) };
  if (q.get("type")) match.type = q.get("type");
  if (q.get("status")) match.status = q.get("status");
  const [items, total] = await Promise.all([c.opportunities.find(match).sort({ deadline: 1 }).skip(skip).limit(limit).toArray(), c.opportunities.countDocuments(match)]);
  return { page, limit, total, items: items.map(opportunityOut) };
}

/** A single public record by id or slug, from the (privacy-filtered) catalog. */
export async function getRecord(kind: "founders" | "businesses", idOrSlug: string, member: boolean) {
  const cat = await getCatalog(member ? "members" : "public");
  const list = kind === "founders" ? cat.founders : cat.businesses;
  const r = (list as { id: string; slug: string }[]).find((x) => x.slug === idOrSlug || x.id === idOrSlug);
  if (!r) throw notFound();
  return r;
}

/** Global search across public records (uses text indexes). */
export async function search(raw: string, member: boolean) {
  const s = raw.trim().slice(0, 100);
  if (s.length < 2) return { founders: [], businesses: [], mentors: [], events: [], opportunities: [] };
  const q = new URLSearchParams({ q: s, limit: "6" });
  const [founders, businesses, mentors, events, opportunities] = await Promise.all(
    (["founders", "businesses", "mentors", "events", "opportunities"] as const).map((k) => listDirectory(k, q, member).then((r) => r.items)),
  );
  return { founders, businesses, mentors, events, opportunities };
}

export const isId = (v: string) => ObjectId.isValid(v) && v.length === 24;

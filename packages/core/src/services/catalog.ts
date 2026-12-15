import { bumpContentVersion, contentVersion } from "./platform";
import "server-only";
import type { ObjectId } from "mongodb";
import { categories as defaultCategories, type Catalog } from "@ysb/shared";
import { cols } from "../db/collections";
import {
  businessOut, categoryOut, clubOut, eventOut, founderOut, hex, institutionOut, learningOut, mentorOut, newsOut, opportunityOut, storyOut,
} from "./serialize";

/**
 * Builds the public catalog from MongoDB.
 * - Members-only profiles are included only for signed-in viewers; private profiles and suspended users never.
 * - Unpublished content is excluded.
 * - Field-level privacy (education, businesses) is applied here, on the server.
 * Cached in-process for a short time; any write that changes public data calls `invalidateCatalog()`.
 */
type Audience = "public" | "members";
const TTL_MS = Number(process.env.CATALOG_CACHE_MS ?? 15_000);
const g = globalThis as unknown as { __ysbCatalog?: Partial<Record<Audience, { at: number; version: number; data: Promise<Catalog> }>> };
const cache = (g.__ysbCatalog ??= {});

/** Clear this process's cache and bump the shared version so the other app (website/admin) refreshes too. */
export function invalidateCatalog() {
  delete cache.public;
  delete cache.members;
  void bumpContentVersion().catch(() => undefined);
}

export async function getCatalog(audience: Audience): Promise<Catalog> {
  const version = TTL_MS > 0 ? await contentVersion() : 0;
  const hit = cache[audience];
  if (hit && hit.version === version && Date.now() - hit.at < TTL_MS) return hit.data;
  const data = buildCatalog(audience).catch((e) => {
    delete cache[audience];
    throw e;
  });
  cache[audience] = { at: Date.now(), version, data };
  return data;
}

async function countBy(coll: { aggregate: (p: object[]) => { toArray: () => Promise<{ _id: ObjectId; n: number }[]> } }, match: object, key: string) {
  const rows = await coll.aggregate([{ $match: match }, { $group: { _id: `$${key}`, n: { $sum: 1 } } }]).toArray();
  return new Map(rows.map((r) => [r._id.toHexString(), r.n]));
}

async function buildCatalog(audience: Audience): Promise<Catalog> {
  const c = await cols();
  const visible = audience === "members" ? ["public", "members"] : ["public"];
  const [activeUsers, founderDocs, bizDocs, mentorDocs, instDocs, clubDocs, eventDocs, oppDocs, learnDocs, storyDocs, newsDocs, edition, catDocs, hofDocs] =
    await Promise.all([
      c.users.find({ status: "Active", deletedAt: { $in: [null, undefined] } }, { projection: { _id: 1, privacy: 1, districtId: 1, roles: 1 } }).toArray(),
      c.founders.find({}).sort({ joined: -1 }).toArray(),
      c.businesses.find({ deletedAt: { $in: [null, undefined] } }).sort({ createdAt: 1 }).toArray(),
      c.mentors.find({}).sort({ createdAt: 1 }).toArray(),
      c.institutions.find({}).sort({ createdAt: 1 }).toArray(),
      c.clubs.find({ status: "Active" }).sort({ createdAt: 1 }).toArray(),
      c.events.find({ status: "Published" }).sort({ date: 1 }).toArray(),
      c.opportunities.find({ publish: "Published" }).sort({ deadline: 1 }).toArray(),
      c.learning.find({ publish: "Published" }).sort({ createdAt: 1 }).toArray(),
      c.stories.find({ publish: "Published" }).sort({ date: -1 }).toArray(),
      c.news.find({ publish: "Published" }).sort({ date: -1 }).toArray(),
      c.awardEditions.find({}).sort({ year: -1 }).limit(1).next(),
      c.awardCategories.find({}).sort({ order: 1 }).toArray(),
      c.hallOfFame.find({}).sort({ year: -1 }).toArray(),
    ]);

  const userById = new Map(activeUsers.map((u) => [u._id.toHexString(), u]));
  const [activeMembers, completedSessions] = await Promise.all([
    countBy(c.clubMembers as never, { status: "Active" }, "clubId"),
    countBy(c.mentorship as never, { status: "Completed" }, "mentorId"),
  ]);

  // Founder → business ids (from the business side, which is the source of truth for the many-to-many link).
  const bizOf = new Map<string, string[]>();
  for (const b of bizDocs) for (const f of b.founderIds) bizOf.set(f.toHexString(), [...(bizOf.get(f.toHexString()) ?? []), b._id.toHexString()]);

  const founders = founderDocs
    .filter((f) => {
      const u = userById.get(f.userId.toHexString());
      return u && visible.includes(u.privacy?.profile ?? "public");
    })
    .map((f) => {
      const u = userById.get(f.userId.toHexString())!;
      return founderOut(f, bizOf.get(f._id.toHexString()) ?? [], { showEducation: u.privacy?.education !== false, showBusinesses: u.privacy?.businesses !== false });
    });

  const mentors = mentorDocs.filter((m) => userById.has(m.userId.toHexString())).map((m) => mentorOut(m, completedSessions.get(m._id.toHexString()) ?? 0));
  const districtsReached = new Set(activeUsers.map((u) => u.districtId).filter(Boolean)).size;
  const fmt = (n: number) => n.toLocaleString("en-IN");

  return {
    founders,
    businesses: bizDocs.map(businessOut),
    mentors,
    institutions: instDocs.map(institutionOut),
    clubs: clubDocs.map((d) => clubOut(d, activeMembers.get(d._id.toHexString()) ?? 0)),
    events: eventDocs.map((e) => eventOut(e, e.liveRegistered ?? 0)),
    opportunities: oppDocs.map(opportunityOut),
    learning: learnDocs.map(learningOut),
    stories: storyDocs.map(storyOut),
    news: newsDocs.map(newsOut),
    awardEdition: edition
      ? { year: edition.year, name: edition.name, status: edition.status, timeline: edition.timeline }
      : { year: new Date().getFullYear() + 1, name: "", status: "", timeline: [] },
    awardCategories: catDocs.map(categoryOut),
    hallOfFame: hofDocs.map((h) => ({ year: h.year, category: h.category, founderId: hex(h.founderId)!, businessId: hex(h.businessId)! })),
    impact: [
      { label: "Registered members", value: fmt(activeUsers.length) },
      { label: "Founder profiles", value: fmt(founderDocs.length) },
      { label: "Campus clubs", value: fmt(clubDocs.length) },
      { label: "Districts reached", value: `${districtsReached} / 64` },
    ],
    categories: defaultCategories,
    generatedAt: new Date().toISOString(),
  };
}

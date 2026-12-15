/**
 * Collection validators ($jsonSchema) and indexes.
 * Run explicitly with `npm run db:setup`; also applied lazily once per server process.
 * Safe to run repeatedly (idempotent).
 */
import type { Db, IndexDescription } from "mongodb";
import { C } from "./collections";

const str = { bsonType: "string" };
const date = { bsonType: "date" };
const oid = { bsonType: "objectId" };
const bool = { bsonType: "bool" };
const num = { bsonType: ["int", "long", "double", "decimal"] };
const strArr = { bsonType: "array", items: str };
const optOid = { bsonType: ["objectId", "null"] };

const VERIFICATION = ["not_submitted", "pending", "under_review", "verified", "rejected", "more_info"];
const STAGES = ["idea", "validation", "pre_seed", "seed", "early", "growth", "established"];
const ROLES = ["student", "founder", "cofounder", "mentor", "investor", "ambassador", "club_admin", "faculty", "district_coord", "division_coord", "national_admin", "website_admin", "content_manager", "editor", "reviewer", "media_manager"];
const PUBLISH = ["Published", "Draft", "Unpublished", "Scheduled"];

type Validator = { required: string[]; properties: Record<string, unknown> };

export const validators: Partial<Record<string, Validator>> = {
  [C.users]: {
    required: ["email", "name", "status", "roles", "isMinor", "locale", "privacy", "createdAt"],
    properties: {
      email: { bsonType: "string", pattern: "^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$" },
      passwordHash: { bsonType: ["string", "null"] },
      name: { bsonType: "string", minLength: 2, maxLength: 120 },
      status: { enum: ["Active", "Suspended"] },
      roles: { bsonType: "array", items: { enum: ROLES } },
      isMinor: bool,
      locale: { enum: ["en", "bn"] },
      privacy: { bsonType: "object", required: ["profile"], properties: { profile: { enum: ["public", "members", "private"] } } },
      createdAt: date,
    },
  },
  [C.sessions]: { required: ["tokenHash", "userId", "expiresAt"], properties: { tokenHash: str, userId: oid, expiresAt: date, client: { enum: ["web", "mobile", "admin"] } } },
  [C.founders]: {
    required: ["userId", "slug", "name", "verification", "districtId"],
    properties: { userId: oid, slug: { bsonType: "string", pattern: "^[a-z0-9-]+$" }, name: str, verification: { enum: VERIFICATION }, skills: strArr, interests: strArr, languages: strArr },
  },
  [C.businesses]: {
    required: ["slug", "name", "tagline", "description", "category", "stage", "districtId", "founded", "founderIds", "verification"],
    properties: {
      slug: { bsonType: "string", pattern: "^[a-z0-9-]+$" },
      name: { bsonType: "string", minLength: 2, maxLength: 120 },
      stage: { enum: STAGES },
      verification: { enum: VERIFICATION },
      founded: { bsonType: ["int", "long", "double"], minimum: 1900, maximum: 2100 },
      founderIds: { bsonType: "array", items: oid },
      team: { bsonType: "array", items: { bsonType: "object", required: ["name", "role"], properties: { name: str, role: str } } },
      products: strArr,
    },
  },
  [C.mentors]: { required: ["userId", "slug", "name", "availability"], properties: { userId: oid, availability: { enum: ["open", "limited", "paused"] }, preferredStages: { bsonType: "array", items: { enum: STAGES } } } },
  [C.events]: {
    required: ["slug", "title", "type", "date", "capacity", "status"],
    properties: { slug: str, title: str, capacity: { ...num, minimum: 0 }, feeBDT: { ...num, minimum: 0 }, status: { enum: PUBLISH } },
  },
  [C.eventRegistrations]: {
    required: ["eventId", "userId", "status", "ticketCode"],
    properties: { eventId: oid, userId: oid, status: { enum: ["Registered", "Waitlisted", "Cancelled"] }, ticketCode: str, attendedAt: { bsonType: ["date", "null"] } },
  },
  [C.nominations]: {
    required: ["categoryKey", "businessId", "founderId", "status", "coi"],
    properties: { businessId: oid, founderId: oid, coi: bool, status: { enum: ["Draft", "Submitted", "Eligibility check", "Under review", "Shortlisted", "Finalist", "Winner", "Not selected", "Withdrawn"] } },
  },
  [C.juryAssignments]: { required: ["juryId", "nominationId"], properties: { juryId: oid, nominationId: oid, submittedAt: { bsonType: ["date", "null"] }, supersedesId: optOid } },
  [C.mentorship]: {
    required: ["mentorId", "menteeUserId", "topic", "status"],
    properties: { mentorId: oid, menteeUserId: oid, status: { enum: ["Pending", "Accepted", "Declined", "Scheduled", "Completed", "Withdrawn"] } },
  },
  [C.connections]: { required: ["requesterId", "addresseeId", "status"], properties: { requesterId: oid, addresseeId: oid, status: { enum: ["pending", "accepted", "rejected", "cancelled"] } } },
  [C.campusApplications]: {
    required: ["institution", "clubName", "districtId", "status", "minorsInvolved"],
    properties: { status: { enum: ["Submitted", "Under review", "Approved", "Rejected", "More information required"] }, minorsInvolved: bool },
  },
  [C.notifications]: { required: ["userId", "kind", "title", "createdAt"], properties: { userId: oid, readAt: { bsonType: ["date", "null"] } } },
  [C.audit]: { required: ["at", "actor", "action", "target"], properties: { at: date, actor: str, action: str, target: str, actorId: optOid } },
  [C.opportunities]: { required: ["slug", "title", "type", "deadline", "status", "publish"], properties: { publish: { enum: PUBLISH }, status: { enum: ["Open", "Closing soon", "Closed"] } } },
  [C.stories]: { required: ["slug", "title", "publish"], properties: { publish: { enum: PUBLISH } } },
  [C.news]: { required: ["slug", "title", "publish"], properties: { publish: { enum: PUBLISH } } },
  [C.learning]: { required: ["slug", "title", "publish"], properties: { publish: { enum: PUBLISH } } },
  [C.jobs]: {
    required: ["kind", "status", "runAt", "attempts", "maxAttempts", "createdAt"],
    properties: { kind: str, status: { enum: ["queued", "running", "done", "failed"] }, runAt: date, attempts: num, maxAttempts: num },
  },
  [C.files]: {
    required: ["ownerId", "purpose", "storageKey", "name", "declaredType", "maxBytes", "visibility", "status", "createdAt"],
    properties: {
      ownerId: oid,
      purpose: { enum: ["avatar", "business_logo", "pitch_deck", "verification_document", "event_image", "cms_image", "cms_document"] },
      storageKey: str,
      name: { bsonType: "string", maxLength: 200 },
      size: { bsonType: ["int", "long", "double", "null"], minimum: 0 },
      visibility: { enum: ["private", "public"] },
      status: { enum: ["pending", "ready", "rejected", "deleted"] },
    },
  },
  [C.pushTokens]: { required: ["userId", "token", "platform"], properties: { userId: oid, token: str, platform: { enum: ["ios", "android", "web"] } } },
  [C.deletionRequests]: { required: ["userId", "requestedAt", "executeAt", "status"], properties: { userId: oid, requestedAt: date, executeAt: date, status: { enum: ["scheduled", "cancelled", "done"] } } },
  [C.sitePages]: {
    required: ["slug", "system", "title", "sections", "seo", "publish", "createdAt", "updatedAt"],
    properties: { slug: { bsonType: "string", pattern: "^[a-z0-9]+(-[a-z0-9]+)*$", maxLength: 80 }, system: { bsonType: "bool" }, sections: { bsonType: "array", maxItems: 80 }, publish: { enum: PUBLISH } },
  },
  [C.revisions]: { required: ["entityType", "entityId", "version", "snapshot", "reason", "at"], properties: { entityType: { enum: ["page", "news", "story", "policy", "block"] }, entityId: oid, version: num, at: date } },
  [C.blocks]: { required: ["name", "section"], properties: { name: str, section: { bsonType: "object" } } },
  [C.media]: { required: ["fileId", "kind", "name", "alt", "uploadedBy", "createdAt"], properties: { fileId: oid, kind: { enum: ["image", "document"] }, alt: { bsonType: "string", maxLength: 200 }, uploadedBy: oid } },
  [C.policies]: { required: ["slug", "title", "body", "version", "publish"], properties: { slug: str, version: num, publish: { enum: ["Published", "Draft"] } } },
  [C.testimonials]: { required: ["quote", "name", "consent", "publish"], properties: { publish: { enum: ["Published", "Draft"] }, consent: { bsonType: "object", required: ["recorded"] } } },
  [C.safeguardingCases]: {
    required: ["reportId", "subject", "status", "openedAt", "dueAt", "timeline"],
    properties: { reportId: oid, status: { enum: ["open", "investigating", "escalated_external", "closed"] }, openedAt: date, dueAt: date, timeline: { bsonType: "array" } },
  },
};

export const indexes: Record<string, IndexDescription[]> = {
  [C.users]: [
    { key: { email: 1 }, unique: true, name: "email_unique" },
    { key: { roles: 1, status: 1 } },
    { key: { districtId: 1 } },
    { key: { name: "text", email: "text" }, name: "users_text" },
    { key: { createdAt: -1 } },
  ],
  [C.sessions]: [
    { key: { tokenHash: 1 }, unique: true },
    { key: { userId: 1 } },
    { key: { expiresAt: 1 }, expireAfterSeconds: 0, name: "sessions_ttl" },
  ],
  [C.authTokens]: [
    { key: { tokenHash: 1 }, unique: true },
    { key: { userId: 1, kind: 1 } },
    { key: { expiresAt: 1 }, expireAfterSeconds: 0, name: "auth_tokens_ttl" },
  ],
  [C.founders]: [
    { key: { slug: 1 }, unique: true },
    { key: { userId: 1 }, unique: true },
    { key: { districtId: 1, founderType: 1, verification: 1 } },
    { key: { joined: -1 } },
    { key: { name: "text", headline: "text", skills: "text", bio: "text" }, name: "founders_text", weights: { name: 10, skills: 4, headline: 3 } },
  ],
  [C.businesses]: [
    { key: { slug: 1 }, unique: true },
    { key: { founderIds: 1 } },
    { key: { category: 1, stage: 1, districtId: 1 } },
    { key: { verification: 1 } },
    { key: { featured: -1, createdAt: -1 } },
    { key: { name: "text", tagline: "text", description: "text", industry: "text" }, name: "businesses_text", weights: { name: 10, tagline: 4 } },
  ],
  [C.mentors]: [
    { key: { slug: 1 }, unique: true },
    { key: { userId: 1 }, unique: true },
    { key: { availability: 1, expertise: 1 } },
    { key: { name: "text", title: "text", expertise: "text", topics: "text" }, name: "mentors_text" },
  ],
  [C.institutions]: [{ key: { slug: 1 }, unique: true }, { key: { districtId: 1, type: 1 } }, { key: { name: "text" }, name: "institutions_text" }],
  [C.clubs]: [{ key: { slug: 1 }, unique: true }, { key: { institutionId: 1 } }],
  [C.clubMembers]: [{ key: { clubId: 1, status: 1 } }, { key: { clubId: 1, userId: 1 }, unique: true, partialFilterExpression: { userId: { $type: "objectId" } } }],
  [C.marketStalls]: [{ key: { clubId: 1, period: 1, status: 1 } }],
  [C.activityReports]: [{ key: { clubId: 1, created: -1 } }, { key: { districtId: 1, status: 1 } }],
  [C.campusApplications]: [{ key: { status: 1, districtId: 1 } }, { key: { created: -1 } }],
  [C.committeeChanges]: [{ key: { clubId: 1, status: 1 } }],
  [C.ideas]: [{ key: { userId: 1, created: -1 } }],
  [C.events]: [{ key: { slug: 1 }, unique: true }, { key: { date: 1, type: 1 } }, { key: { status: 1, date: 1 } }, { key: { title: "text", summary: "text" }, name: "events_text" }],
  [C.eventRegistrations]: [
    { key: { eventId: 1, userId: 1 }, unique: true },
    { key: { ticketCode: 1 }, unique: true },
    { key: { userId: 1, status: 1 } },
    { key: { eventId: 1, status: 1 } },
  ],
  [C.opportunities]: [{ key: { slug: 1 }, unique: true }, { key: { type: 1, deadline: 1 } }, { key: { title: "text", org: "text", description: "text" }, name: "opportunities_text" }],
  [C.opportunityTracks]: [{ key: { userId: 1, opportunityId: 1 }, unique: true }],
  [C.learning]: [{ key: { slug: 1 }, unique: true }, { key: { topic: 1, format: 1, level: 1 } }, { key: { title: "text", summary: "text", topic: "text" }, name: "learning_text" }],
  [C.courseProgress]: [{ key: { userId: 1, resourceSlug: 1 }, unique: true }],
  [C.stories]: [{ key: { slug: 1 }, unique: true }, { key: { publish: 1, date: -1 } }],
  [C.news]: [{ key: { slug: 1 }, unique: true }, { key: { publish: 1, date: -1 } }],
  [C.pages]: [{ key: { key: 1 }, unique: true }],
  [C.awardEditions]: [{ key: { year: 1 }, unique: true }],
  [C.awardCategories]: [{ key: { key: 1 }, unique: true }, { key: { editionYear: 1, order: 1 } }],
  [C.nominations]: [
    { key: { categoryKey: 1, businessId: 1 }, unique: true, partialFilterExpression: { status: { $in: ["Draft", "Submitted", "Eligibility check", "Under review", "Shortlisted", "Finalist", "Winner", "Not selected"] } }, name: "one_active_nomination_per_category" },
    { key: { status: 1 } },
    { key: { nominatorUserId: 1 } },
  ],
  [C.juryMembers]: [{ key: { userId: 1 }, sparse: true }],
  [C.juryAssignments]: [{ key: { juryId: 1, nominationId: 1 } }, { key: { nominationId: 1 } }],
  [C.hallOfFame]: [{ key: { year: -1 } }],
  [C.mentorship]: [{ key: { mentorId: 1, status: 1 } }, { key: { menteeUserId: 1, created: -1 } }],
  [C.connections]: [{ key: { requesterId: 1, addresseeId: 1 }, unique: true }, { key: { addresseeId: 1, status: 1 } }],
  [C.follows]: [{ key: { followerId: 1, followeeId: 1 }, unique: true }, { key: { followeeId: 1 } }],
  [C.savedProfiles]: [{ key: { userId: 1, founderId: 1 }, unique: true }],
  [C.collaborations]: [{ key: { toId: 1, status: 1 } }],
  [C.introRequests]: [{ key: { businessId: 1, status: 1 } }],
  [C.reports]: [{ key: { status: 1, safeguarding: -1, createdAt: -1 } }],
  [C.notifications]: [{ key: { userId: 1, createdAt: -1 } }, { key: { userId: 1, readAt: 1 } }],
  [C.audit]: [{ key: { at: -1 } }, { key: { targetType: 1, targetId: 1 } }, { key: { actorId: 1, at: -1 } }],
  [C.verificationDecisions]: [{ key: { subjectType: 1, subjectId: 1, at: -1 } }],
  [C.profileViews]: [{ key: { founderId: 1, month: 1 }, unique: true }],
  [C.rateLimits]: [{ key: { expiresAt: 1 }, expireAfterSeconds: 0, name: "rate_limits_ttl" }],
  [C.contactMessages]: [{ key: { status: 1, createdAt: -1 } }],
  [C.newsletter]: [{ key: { email: 1 }, unique: true }],
  [C.jobs]: [
    { key: { status: 1, runAt: 1 } },
    { key: { dedupeKey: 1 }, unique: true, partialFilterExpression: { status: { $in: ["queued", "running"] }, dedupeKey: { $type: "string" } }, name: "one_pending_job_per_dedupe_key" },
    // Finished jobs are kept 30 days for troubleshooting, then removed.
    { key: { finishedAt: 1 }, expireAfterSeconds: 30 * 86400, name: "jobs_finished_ttl" },
  ],
  [C.files]: [{ key: { ownerId: 1, purpose: 1, createdAt: -1 } }, { key: { storageKey: 1 }, unique: true }, { key: { subjectId: 1 }, sparse: true }, { key: { status: 1, createdAt: 1 } }],
  [C.pushTokens]: [{ key: { token: 1 }, unique: true }, { key: { userId: 1 } }],
  [C.deletionRequests]: [{ key: { userId: 1 }, unique: true, partialFilterExpression: { status: "scheduled" }, name: "one_scheduled_deletion_per_user" }, { key: { status: 1, executeAt: 1 } }],
  [C.safeguardingCases]: [{ key: { status: 1, dueAt: 1 } }, { key: { reportId: 1 }, unique: true }],
  [C.sitePages]: [
    // Built-in pages and custom pages have separate address spaces (/about vs /p/about).
    { key: { system: 1, slug: 1 }, unique: true },
    { key: { workflow: 1, scheduledAt: 1 } },
  ],
  [C.revisions]: [{ key: { entityType: 1, entityId: 1, version: -1 } }],
  [C.blocks]: [{ key: { name: 1 } }],
  [C.media]: [{ key: { deletedAt: 1, createdAt: -1 } }, { key: { category: 1 } }, { key: { fileId: 1 } }, { key: { name: "text", alt: "text", caption: "text" }, name: "media_text" }],
  [C.faqs]: [{ key: { publish: 1, order: 1 } }, { key: { category: 1 } }],
  [C.testimonials]: [{ key: { publish: 1, order: 1 } }],
  [C.partners]: [{ key: { publish: 1, order: 1 } }],
  [C.team]: [{ key: { publish: 1, group: 1, order: 1 } }],
  [C.programmes]: [{ key: { publish: 1, order: 1 } }],
  [C.announcements]: [{ key: { publish: 1, startsAt: 1, endsAt: 1 } }],
  [C.policies]: [{ key: { slug: 1 }, unique: true }],
};

export async function ensureSchema(db: Db, log: (m: string) => void = () => {}) {
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
  for (const name of Object.values(C)) {
    const v = validators[name];
    const validator = v ? { $jsonSchema: { bsonType: "object", required: v.required, properties: v.properties } } : undefined;
    if (!existing.has(name)) {
      await db.createCollection(name, validator ? { validator, validationLevel: "moderate", validationAction: "error" } : {});
      log(`created ${name}`);
    } else if (validator) {
      // collMod needs the dbAdmin role; a plain readWrite user keeps the validator set at creation time.
      await db.command({ collMod: name, validator, validationLevel: "moderate", validationAction: "error" }).catch((e: Error) => log(`skipped validator update for ${name}: ${e.message}`));
    }
    const idx = indexes[name];
    if (idx?.length) await db.collection(name).createIndexes(idx);
  }
  log("indexes and validators are up to date");
}

import "server-only";
import { storageConfigured } from "../files/storage";
import { pushEnabled } from "./push";
import { jobsMode } from "../jobs/queue";
import { ObjectId } from "mongodb";
import { districtById, districts, divisions, daysUntil, slugify, todayISO, type Role, type VerificationStatus } from "@ysb/shared";
import { cols } from "../db/collections";
import type { UserDoc } from "../db/types";
import type { Viewer } from "../auth/session";
import { ADULT_ONLY_ROLES } from "../auth/permissions";
import { revokeAllSessions } from "../auth/session";
import { badRequest, conflict, forbidden, notFound } from "../http";
import type * as V from "../validators";
import type { z } from "zod";
import { audit, getSettings, notify, SETTINGS_DEFAULTS, type PlatformSettings } from "./platform";
import { invalidateCatalog } from "./catalog";
import { uniqueSlug } from "./auth";

type In<S extends z.ZodType> = z.infer<S>;
const now = () => new Date();
const id24 = (v: string) => {
  if (!ObjectId.isValid(v) || v.length !== 24) throw notFound();
  return new ObjectId(v);
};
const monthLabels = (n: number) => {
  const out: { key: string; label: string }[] = [];
  const d = new Date();
  d.setUTCDate(1);
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
    out.push({ key: x.toISOString().slice(0, 7), label: x.toLocaleString("en", { month: "short", timeZone: "UTC" }) });
  }
  return out;
};
const divisionOf = (districtId: string) => districtById(districtId)?.divisionId;

// ───────── Overview & analytics
export async function overview() {
  const c = await cols();
  const months = monthLabels(6);
  const since = new Date(months[0].key + "-01T00:00:00Z");
  const [members, before, byMonth, byDistrict, founderTotal, founderVerified, bizTotal, bizVerified, clubs, pendingApps, minorApps, pendingFounders, pendingBiz, pendingMentors, regAgg, noms, mentorship, openReports, assignments, recent] =
    await Promise.all([
      c.users.countDocuments({ status: "Active" }),
      c.users.countDocuments({ status: "Active", createdAt: { $lt: since } }),
      c.users.aggregate<{ _id: string; n: number }>([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, n: { $sum: 1 } } }]).toArray(),
      c.users.aggregate<{ _id: string; n: number }>([{ $match: { status: "Active" } }, { $group: { _id: "$districtId", n: { $sum: 1 } } }]).toArray(),
      c.founders.countDocuments({}),
      c.founders.countDocuments({ verification: "verified" }),
      c.businesses.countDocuments({ deletedAt: { $in: [null, undefined] } }),
      c.businesses.countDocuments({ deletedAt: { $in: [null, undefined] }, verification: "verified" }),
      c.clubs.countDocuments({ status: "Active" }),
      c.campusApplications.countDocuments({ status: { $in: ["Submitted", "Under review", "More information required"] } }),
      c.campusApplications.countDocuments({ status: { $in: ["Submitted", "Under review", "More information required"] }, minorsInvolved: true }),
      c.founders.countDocuments({ verification: { $in: ["pending", "under_review"] } }),
      c.businesses.countDocuments({ deletedAt: { $in: [null, undefined] }, verification: { $in: ["pending", "under_review"] } }),
      c.mentors.countDocuments({ verification: { $in: ["pending", "under_review"] } }),
      c.events.aggregate<{ n: number }>([{ $group: { _id: null, n: { $sum: { $add: ["$registeredBase", { $ifNull: ["$liveRegistered", 0] }] } } } }]).toArray(),
      c.nominations.countDocuments({ status: { $ne: "Withdrawn" } }),
      c.mentorship.countDocuments({}),
      c.reports.countDocuments({ status: "Open" }),
      Promise.all([
        c.juryAssignments.aggregate<{ total: number; done: number }>([{ $match: { supersedesId: { $in: [null, undefined] } } }, { $group: { _id: null, total: { $sum: 1 }, done: { $sum: { $cond: [{ $ifNull: ["$submittedAt", false] }, 1, 0] } } } }]).toArray(),
        c.juryMembers.aggregate<{ total: number; done: number }>([{ $group: { _id: null, total: { $sum: "$assignedBase" }, done: { $sum: "$completedBase" } } }]).toArray(),
      ]).then(([a, b]) => [{ total: (a[0]?.total ?? 0) + (b[0]?.total ?? 0), done: (a[0]?.done ?? 0) + (b[0]?.done ?? 0) }]),
      c.audit.find({}).sort({ at: -1 }).limit(5).toArray(),
    ]);
  let running = before;
  const growth = months.map((m) => ({ label: m.label, value: (running += byMonth.find((x) => x._id === m.key)?.n ?? 0) }));
  const divCount: Record<string, number> = {};
  for (const d of byDistrict) {
    const dv = divisionOf(d._id);
    if (dv) divCount[dv] = (divCount[dv] ?? 0) + d.n;
  }
  return {
    members,
    founderTotal,
    founderVerified,
    bizTotal,
    bizVerified,
    clubs,
    pendingApps,
    minorApps,
    pendingVerification: pendingFounders + pendingBiz + pendingMentors,
    registrations: regAgg[0]?.n ?? 0,
    nominations: noms,
    mentorship,
    openReports,
    jury: { done: assignments[0]?.done ?? 0, total: assignments[0]?.total ?? 0 },
    growth,
    byDivision: divisions.map((d) => ({ label: d.name, value: divCount[d.id] ?? 0 })),
    recentAudit: recent.map(auditOut),
  };
}

export async function analytics() {
  const c = await cols();
  const months = monthLabels(6);
  const since = new Date(months[0].key + "-01T00:00:00Z");
  const [active30, byDistrict, pastEvents, oppCount, regsByMonth, bizByCat, roles] = await Promise.all([
    c.sessions.distinct("userId", { lastSeenAt: { $gte: new Date(Date.now() - 30 * 86400_000) } }),
    c.users.aggregate<{ _id: string; n: number }>([{ $match: { status: "Active" } }, { $group: { _id: "$districtId", n: { $sum: 1 } } }]).toArray(),
    c.events.find({ status: "Published" }, { projection: { _id: 1, date: 1 } }).toArray(),
    c.opportunities.countDocuments({ publish: "Published" }),
    c.eventRegistrations.aggregate<{ _id: string; n: number }>([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } }, n: { $sum: 1 } } }]).toArray(),
    c.businesses.aggregate<{ _id: string; n: number }>([{ $match: { deletedAt: { $in: [null, undefined] } } }, { $group: { _id: "$category", n: { $sum: 1 } } }, { $sort: { n: -1 } }]).toArray(),
    c.users.aggregate<{ _id: string; n: number }>([{ $match: { status: "Active" } }, { $unwind: "$roles" }, { $group: { _id: "$roles", n: { $sum: 1 } } }]).toArray(),
  ]);
  const past = pastEvents.filter((e) => daysUntil(e.date) < 0).map((e) => e._id);
  const [pastRegs, attended] = await Promise.all([
    c.eventRegistrations.countDocuments({ eventId: { $in: past }, status: "Registered" }),
    c.eventRegistrations.countDocuments({ eventId: { $in: past }, status: "Registered", attendedAt: { $ne: null } }),
  ]);
  const roleN = (r: string[]) => roles.filter((x) => r.includes(x._id)).reduce((a, x) => a + x.n, 0);
  return {
    active30: active30.length,
    districtsReached: byDistrict.filter((d) => d._id).length,
    attendanceRate: pastRegs ? Math.round((attended / pastRegs) * 100) : null,
    opportunities: oppCount,
    registrationsByMonth: months.map((m) => ({ label: m.label, value: regsByMonth.find((x) => x._id === m.key)?.n ?? 0 })),
    topDistricts: byDistrict.filter((d) => d._id).sort((a, b) => b.n - a.n).slice(0, 8).map((d) => ({ label: districtById(d._id)?.name ?? d._id, value: d.n })),
    businessesByCategory: bizByCat.map((b) => ({ label: b._id, value: b.n })),
    membersByRole: [
      { label: "Students", value: roleN(["student", "ambassador"]) },
      { label: "Founders", value: roleN(["founder", "cofounder"]) },
      { label: "Mentors", value: roleN(["mentor"]) },
      { label: "Investors", value: roleN(["investor"]) },
      { label: "Other", value: roleN(["club_admin", "faculty", "district_coord", "division_coord", "national_admin"]) },
    ],
  };
}

// ───────── Users & roles
export async function listUsers(q: string, role: string, limit = 500) {
  const { users, founders, mentors } = await cols();
  const filter: Record<string, unknown> = { deletedAt: { $in: [null, undefined] } };
  if (q) filter.$or = [{ name: { $regex: escapeRe(q), $options: "i" } }, { email: { $regex: escapeRe(q), $options: "i" } }];
  if (role) filter.roles = role;
  const [list, total] = await Promise.all([users.find(filter).sort({ createdAt: -1 }).limit(limit).toArray(), users.countDocuments(filter)]);
  const fIds = list.map((u) => u.founderProfileId).filter(Boolean) as ObjectId[];
  const mIds = list.map((u) => u.mentorProfileId).filter(Boolean) as ObjectId[];
  const [fs, ms] = await Promise.all([founders.find({ _id: { $in: fIds } }, { projection: { verification: 1 } }).toArray(), mentors.find({ _id: { $in: mIds } }, { projection: { verification: 1 } }).toArray()]);
  const ver = new Map([...fs, ...ms].map((x) => [x._id.toHexString(), x.verification]));
  return {
    total,
    users: list.map((u) => ({
      id: u._id.toHexString(), name: u.name, email: u.email, roles: u.roles, district: u.districtId, joined: u.createdAt.toISOString().slice(0, 10),
      verification: (ver.get(u.founderProfileId?.toHexString() ?? "") ?? ver.get(u.mentorProfileId?.toHexString() ?? "") ?? "not_submitted") as VerificationStatus,
      status: u.status, isMinor: u.isMinor,
    })),
  };
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").slice(0, 80);

export async function setUserStatus(v: Viewer, id: string, status: "Active" | "Suspended", reason?: string) {
  const { users } = await cols();
  const u = await users.findOne({ _id: id24(id) });
  if (!u) throw notFound("User not found.");
  if (u._id.equals(v.user._id)) throw badRequest("You can't suspend your own account.");
  if (u.roles.includes("national_admin") && status === "Suspended") throw forbidden("National Admin accounts can only be suspended by a Super Admin.");
  await users.updateOne({ _id: u._id }, { $set: { status, updatedAt: now() } });
  if (status === "Suspended") await revokeAllSessions(u._id);
  await audit(v, status === "Suspended" ? "Suspended user" : "Reactivated user", u.name, { targetType: "user", targetId: id, meta: reason ? { reason } : undefined });
  invalidateCatalog();
}

export async function setUserRoles(v: Viewer, id: string, roles: Role[]) {
  const c = await cols();
  const u = await c.users.findOne({ _id: id24(id) });
  if (!u) throw notFound("User not found.");
  const next = [...new Set(roles)];
  const hadAdmin = u.roles.includes("national_admin");
  if (next.includes("national_admin") !== hadAdmin) throw forbidden("Assigning or removing National Admin requires Super Admin approval and two-factor authentication.");
  if (u.isMinor && next.some((r) => ADULT_ONLY_ROLES.includes(r))) throw forbidden("Members under 18 can't hold mentor, investor, faculty, coordinator or admin roles.");
  if (["club_admin", "faculty", "ambassador"].some((r) => next.includes(r as Role)) && !u.clubId) throw badRequest("Link the member to a club before granting club roles.");
  const set: Partial<UserDoc> = { roles: next, updatedAt: now() };
  if ((next.includes("founder") || next.includes("cofounder")) && !u.founderProfileId) {
    const _id = new ObjectId();
    await c.founders.insertOne({
      _id, userId: u._id, slug: await uniqueSlug(u.name, "founders"), name: u.name, headline: u.headline, bio: "", districtId: u.districtId, institution: u.institution ?? "", education: "",
      founderType: "Solo founder", skills: [], interests: [], languages: ["Bangla", "English"], achievements: [], verification: "not_submitted", joined: todayISO(), createdAt: now(), updatedAt: now(),
    });
    set.founderProfileId = _id;
  }
  if (next.includes("mentor") && !u.mentorProfileId) {
    const _id = new ObjectId();
    await c.mentors.insertOne({
      _id, userId: u._id, slug: await uniqueSlug(u.name, "mentors"), name: u.name, title: u.headline || "Mentor", org: "", expertise: [], industries: [], years: 0, bio: "",
      topics: [], availability: "paused", preferredStages: [], districtId: u.districtId, sessionsBase: 0, verification: "pending", createdAt: now(), updatedAt: now(),
    });
    set.mentorProfileId = _id;
  }
  await c.users.updateOne({ _id: u._id }, { $set: set });
  await audit(v, "Roles updated", `${u.name}: ${next.join(", ")}`, { targetType: "user", targetId: id, meta: { before: u.roles, after: next } });
  invalidateCatalog();
  return { roles: next };
}

// ───────── Moderation
export async function listReports() {
  const { reports } = await cols();
  const rs = await reports.find({}).sort({ status: 1, safeguarding: -1, createdAt: -1 }).limit(300).toArray();
  return rs.map((r) => ({ id: r._id.toHexString(), subject: r.subject, subjectType: r.subjectType, reason: r.reason, by: `${r.reporters} member${r.reporters === 1 ? "" : "s"}`, date: r.createdAt.toISOString().slice(0, 10), status: r.status, safeguarding: r.safeguarding }));
}

export async function moderate(v: Viewer, id: string, action: "dismiss" | "remove", note?: string) {
  const c = await cols();
  const r = await c.reports.findOne({ _id: id24(id) });
  if (!r) throw notFound("Report not found.");
  if (r.status !== "Open") throw conflict("This report was already handled.");
  if (action === "remove" && r.subjectId && ObjectId.isValid(r.subjectId) && r.subjectId.length === 24) {
    const sid = new ObjectId(r.subjectId);
    if (r.subjectType === "business") await c.businesses.updateOne({ _id: sid }, { $set: { deletedAt: now() } });
    if (r.subjectType === "story") await c.stories.updateOne({ _id: sid }, { $set: { publish: "Unpublished" } });
    if (r.subjectType === "founder") {
      const f = await c.founders.findOne({ _id: sid });
      if (f) await c.users.updateOne({ _id: f.userId }, { $set: { "privacy.profile": "private" } });
    }
    if (r.subjectType === "mentor") {
      const m = await c.mentors.findOne({ _id: sid });
      if (m) await c.users.updateOne({ _id: m.userId }, { $set: { "privacy.profile": "private" } });
    }
    invalidateCatalog();
  }
  await c.reports.updateOne({ _id: r._id }, { $set: { status: action === "dismiss" ? "Dismissed" : "Actioned", resolvedBy: v.user._id, updatedAt: now() } });
  await audit(v, action === "dismiss" ? "Report dismissed" : "Content removed after report", r.subject, { targetType: "report", targetId: id, meta: note ? { note } : undefined });
}

// ───────── Verification
type Kind = "founders" | "businesses" | "mentors";
export async function verificationQueue(kind: Kind) {
  const c = await cols();
  if (kind === "founders") {
    const fs = await c.founders.find({}).toArray();
    return fs.map((f) => ({ id: f._id.toHexString(), label: f.name, sub: f.headline, status: f.verification, date: f.joined, docs: "National ID (front & back)" }));
  }
  if (kind === "businesses") {
    const bs = await c.businesses.find({ deletedAt: { $in: [null, undefined] } }).toArray();
    return bs.map((b) => ({ id: b._id.toHexString(), label: b.name, sub: `${b.category} · ${districtById(b.districtId)?.name ?? ""}`, status: b.verification, date: b.createdAt.toISOString().slice(0, 10), docs: "Trade licence, TIN certificate" }));
  }
  const ms = await c.mentors.find({}).toArray();
  return ms.map((m) => ({ id: m._id.toHexString(), label: m.name, sub: m.title, status: m.verification, date: m.createdAt.toISOString().slice(0, 10), docs: "CV, 2 references" }));
}

export async function decideVerification(v: Viewer, kind: Kind, id: string, status: VerificationStatus, note?: string) {
  const c = await cols();
  const _id = id24(id);
  const coll = kind === "founders" ? c.founders : kind === "businesses" ? c.businesses : c.mentors;
  const doc = (await (coll as typeof c.founders).findOneAndUpdate({ _id }, { $set: { verification: status, updatedAt: now() } })) as unknown as { name: string; userId?: ObjectId; founderIds?: ObjectId[] } | null;
  if (!doc) throw notFound("Record not found.");
  const subjectType = kind === "founders" ? "founder" : kind === "businesses" ? "business" : "mentor";
  await c.verificationDecisions.insertOne({ _id: new ObjectId(), subjectType, subjectId: _id, status, note, reviewerId: v.user._id, at: now() });
  await audit(v, `Verification → ${status.replace("_", " ")}`, doc.name, { targetType: subjectType, targetId: id, meta: note ? { note } : undefined });
  const label = { verified: "verified", rejected: "not approved", more_info: "needs more information", under_review: "under review", pending: "pending", not_submitted: "not submitted" }[status];
  const recipients: ObjectId[] = [];
  if (doc.userId) recipients.push(doc.userId);
  if (doc.founderIds?.length) recipients.push(...(await c.founders.find({ _id: { $in: doc.founderIds } }, { projection: { userId: 1 } }).toArray()).map((f) => f.userId));
  for (const r of recipients) await notify(r, { kind: "verification", title: `${doc.name} is ${label}`, body: note && status !== "verified" ? note : "See your dashboard for details.", href: kind === "businesses" ? "/dashboard/businesses" : "/dashboard/profile" });
  invalidateCatalog();
}

// ───────── Campus
export async function listCampusApplications() {
  const { campusApplications } = await cols();
  const as = await campusApplications.find({}).sort({ createdAt: -1 }).toArray();
  return as.map((a) => ({ id: a._id.toHexString(), institution: a.institution, type: a.type, districtId: a.districtId, clubName: a.clubName, organiser: a.organiser, advisor: a.advisor, motivation: a.motivation, status: a.status, created: a.created, minorsInvolved: a.minorsInvolved }));
}

export async function decideCampusApplication(v: Viewer, id: string, status: In<typeof V.campusDecisionSchema>["status"], note?: string) {
  const c = await cols();
  const a = await c.campusApplications.findOne({ _id: id24(id) });
  if (!a) throw notFound("Application not found.");
  if (a.status === "Approved" || a.status === "Rejected") throw conflict("This application has already been decided.");
  if (status === "Approved" && (a.type === "School" || a.minorsInvolved) && !(a.safeguardingLead || a.safeguardingConfirmed) && !a.isDemo) throw badRequest("School clubs need a named safeguarding lead before approval.");
  await c.campusApplications.updateOne({ _id: a._id }, { $set: { status, reviewerId: v.user._id, updatedAt: now() } });
  if (status === "Approved") {
    let inst = await c.institutions.findOne({ name: a.institution });
    if (!inst) {
      const _id = new ObjectId();
      await c.institutions.insertOne({ _id, slug: await uniqueInstitutionSlug(a.institution), name: a.institution, type: a.type as never, districtId: a.districtId, website: "", clubStatus: "active", students: 0, verification: "verified", createdAt: now(), updatedAt: now() });
      inst = await c.institutions.findOne({ _id });
    } else await c.institutions.updateOne({ _id: inst._id }, { $set: { clubStatus: "active", updatedAt: now() } });
    const clubId = new ObjectId();
    await c.clubs.insertOne({
      _id: clubId, slug: `${slugify(a.clubName)}-${clubId.toHexString().slice(-4)}`, name: a.clubName, institutionId: inst!._id, founded: new Date().getFullYear(), membersBase: 0,
      president: a.organiser, vicePresident: "", generalSecretary: "", facultyAdvisor: a.advisor, activities: a.activities ? [a.activities.slice(0, 80)] : [], marketsHeld: 0, status: "Active", createdAt: now(), updatedAt: now(),
    });
    if (a.submittedBy) {
      await c.users.updateOne({ _id: a.submittedBy }, { $set: { clubId }, $addToSet: { roles: "club_admin", scopes: { role: "club_admin", scopeType: "club", scopeId: clubId.toHexString() } } });
      await c.clubMembers.insertOne({ _id: new ObjectId(), clubId, userId: a.submittedBy, name: a.organiser, dept: "", year: "", status: "Active", role: "President", createdAt: now(), updatedAt: now() });
    }
    invalidateCatalog();
  } else if (status === "Under review" || status === "More information required") {
    const inst = await c.institutions.findOne({ name: a.institution });
    if (inst && inst.clubStatus === "none") await c.institutions.updateOne({ _id: inst._id }, { $set: { clubStatus: "pending" } });
    invalidateCatalog();
  }
  if (a.submittedBy) await notify(a.submittedBy, { kind: "campus", title: `${a.clubName}: ${status}`, body: note ?? (status === "Approved" ? "Your club dashboard is ready." : "See the campus page for next steps."), href: status === "Approved" ? "/dashboard/club" : "/campus" });
  await audit(v, `Campus application → ${status}`, a.institution, { targetType: "campus_application", targetId: id, meta: note ? { note } : undefined });
}

async function uniqueInstitutionSlug(name: string) {
  const { institutions } = await cols();
  const base = slugify(name);
  let slug = base;
  for (let i = 2; await institutions.findOne({ slug }, { projection: { _id: 1 } }); i++) slug = `${base}-${i}`;
  return slug;
}

// ───────── Events
export async function listEvents() {
  const { events } = await cols();
  const es = await events.find({}).sort({ date: 1 }).toArray();
  return es.map((e) => ({ id: e._id.toHexString(), slug: e.slug, title: e.title, organizer: e.organizer, date: e.date, type: e.type, registered: e.registeredBase + (e.liveRegistered ?? 0), capacity: e.capacity, status: e.status }));
}

export async function createEvent(v: Viewer, input: In<typeof V.eventCreateSchema>) {
  const { events } = await cols();
  const _id = new ObjectId();
  const base = slugify(input.title);
  let slug = base;
  for (let i = 2; await events.findOne({ slug }, { projection: { _id: 1 } }); i++) slug = `${base}-${i}`;
  await events.insertOne({
    _id, slug, title: input.title, type: input.type as never, date: input.date, time: input.time ?? "TBC", venue: input.venue ?? "TBC", districtId: input.districtId ?? v.user.districtId,
    mode: input.mode ?? "In person", organizer: "YSB National Secretariat", capacity: input.capacity, registeredBase: 0, liveRegistered: 0, deadline: input.deadline ?? input.date,
    summary: input.summary ?? "", agenda: [], speakers: [], eligibility: input.eligibility ?? "Open to all YSB members.", teamRegistration: input.teamRegistration ?? false, feeBDT: input.feeBDT ?? 0,
    status: input.status, createdBy: v.user._id, createdAt: now(), updatedAt: now(),
  });
  await audit(v, input.status === "Published" ? "Event published" : "Event created (draft)", input.title, { targetType: "event", targetId: _id.toHexString() });
  invalidateCatalog();
  return { id: _id.toHexString(), slug };
}

export async function updateEvent(v: Viewer, id: string, patch: In<typeof V.eventUpdateSchema>) {
  const { events } = await cols();
  const e = await events.findOneAndUpdate({ _id: id24(id) }, { $set: { ...patch, updatedAt: now() } as never });
  if (!e) throw notFound("Event not found.");
  await audit(v, patch.status ? `Event → ${patch.status}` : "Event updated", e.title, { targetType: "event", targetId: id });
  invalidateCatalog();
}

export async function participants(id: string) {
  const { events, eventRegistrations, users } = await cols();
  const e = await events.findOne({ _id: id24(id) });
  if (!e) throw notFound("Event not found.");
  const regs = await eventRegistrations.find({ eventId: e._id, status: { $ne: "Cancelled" } }).sort({ createdAt: 1 }).toArray();
  const us = await users.find({ _id: { $in: regs.map((r) => r.userId) } }, { projection: { name: 1, isMinor: 1 } }).toArray();
  const byId = new Map(us.map((u) => [u._id.toHexString(), u]));
  return {
    event: { id, slug: e.slug, title: e.title, registeredBase: e.registeredBase },
    participants: regs.map((r) => ({ id: r._id.toHexString(), name: byId.get(r.userId.toHexString())?.name ?? "Member", status: r.status, team: r.team, ticketCode: r.ticketCode, attended: !!r.attendedAt, minor: !!byId.get(r.userId.toHexString())?.isMinor })),
  };
}

export async function markAttendance(v: Viewer, eventId: string, input: In<typeof V.attendanceSchema>) {
  const { events, eventRegistrations } = await cols();
  const e = await events.findOne({ _id: id24(eventId) });
  if (!e) throw notFound("Event not found.");
  const filter = input.registrationId ? { _id: id24(input.registrationId) } : input.ticketCode ? { ticketCode: input.ticketCode.toUpperCase().trim() } : null;
  if (!filter) throw badRequest("Provide a registration or ticket code.");
  const r = await eventRegistrations.findOne({ ...filter, eventId: e._id });
  if (!r) throw notFound("No matching registration for this event.");
  if (r.status !== "Registered") throw badRequest(`This ticket is ${r.status.toLowerCase()}.`);
  if (r.attendedAt) return { alreadyCheckedIn: true };
  await eventRegistrations.updateOne({ _id: r._id }, { $set: { attendedAt: now(), checkedInBy: v.user._id, updatedAt: now() } });
  await notify(r.userId, { kind: "event", title: `Checked in: ${e.title}`, body: "Your participation certificate is now available.", href: "/dashboard/certificates" });
  await audit(v, "Attendance recorded", `${e.title} · ${r.ticketCode}`, { targetType: "event_registration", targetId: r._id.toHexString() });
  return { alreadyCheckedIn: false };
}

// ───────── Awards & jury
export async function listNominations() {
  const c = await cols();
  const [noms, bizs, cats, assigns, jury] = await Promise.all([
    c.nominations.find({ status: { $ne: "Withdrawn" } }).sort({ createdAt: 1 }).toArray(),
    c.businesses.find({}, { projection: { name: 1 } }).toArray(),
    c.awardCategories.find({}).toArray(),
    c.juryAssignments.find({ supersedesId: { $in: [null, undefined] } }).toArray(),
    c.juryMembers.find({}).toArray(),
  ]);
  const bName = new Map(bizs.map((b) => [b._id.toHexString(), b.name]));
  const jName = new Map(jury.map((j) => [j._id.toHexString(), j.name]));
  return noms.map((n) => ({
    id: n._id.toHexString(), categoryId: n.categoryKey, category: cats.find((x) => x.key === n.categoryKey)?.name ?? n.categoryKey, businessId: n.businessId.toHexString(),
    business: bName.get(n.businessId.toHexString()) ?? "—", status: n.status, submitted: n.submitted, isNew: !n.isDemo && daysUntil(n.submitted) > -14,
    jury: assigns.filter((a) => a.nominationId.equals(n._id)).map((a) => jName.get(a.juryId.toHexString()) ?? "—"),
  }));
}

export async function setNominationStatus(v: Viewer, id: string, status: In<typeof V.nominationStatusSchema>["status"]) {
  const c = await cols();
  const _id = id24(id);
  if ((status === "Finalist" || status === "Winner") && (await c.juryAssignments.countDocuments({ nominationId: _id, submittedAt: null }))) {
    throw forbidden("Results can be published only after all jury evaluations for this nomination are submitted.");
  }
  const n = await c.nominations.findOneAndUpdate({ _id, status: { $ne: "Withdrawn" } }, { $set: { status, updatedAt: now() } });
  if (!n) throw notFound("Nomination not found.");
  if (n.nominatorUserId) await notify(n.nominatorUserId, { kind: "award", title: `Nomination update: ${status}`, body: "Track progress in your dashboard.", href: "/dashboard/awards" });
  await audit(v, `Nomination → ${status}`, id, { targetType: "nomination", targetId: id });
}

export async function juryOverview() {
  const c = await cols();
  const [jury, assigns, noms, bizs, cats] = await Promise.all([
    c.juryMembers.find({}).sort({ createdAt: 1 }).toArray(),
    c.juryAssignments.find({}).sort({ createdAt: 1 }).toArray(),
    c.nominations.find({ status: { $ne: "Withdrawn" } }).toArray(),
    c.businesses.find({}, { projection: { name: 1 } }).toArray(),
    c.awardCategories.find({}).toArray(),
  ]);
  const bName = new Map(bizs.map((b) => [b._id.toHexString(), b.name]));
  const nom = new Map(noms.map((n) => [n._id.toHexString(), n]));
  const current = assigns.filter((a) => !assigns.some((x) => x.supersedesId?.equals(a._id)));
  return {
    jury: jury.map((j) => {
      const mine = current.filter((a) => a.juryId.equals(j._id) && !a.supersedesId);
      return { id: j._id.toHexString(), name: j.name, expertise: j.expertise, coi: j.coi, assigned: j.assignedBase + mine.length, completed: j.completedBase + mine.filter((a) => a.submittedAt).length };
    }),
    nominations: noms.map((n) => ({ id: n._id.toHexString(), label: `${bName.get(n.businessId.toHexString()) ?? "—"} — ${cats.find((x) => x.key === n.categoryKey)?.name ?? n.categoryKey}` })),
    evaluations: current
      .filter((a) => a.submittedAt && a.scores)
      .map((a) => {
        const n = nom.get(a.nominationId.toHexString());
        return {
          id: a._id.toHexString(), business: n ? bName.get(n.businessId.toHexString()) ?? "—" : "—", category: n ? cats.find((x) => x.key === n.categoryKey)?.name ?? "" : "",
          jury: jury.find((j) => j._id.equals(a.juryId))?.name ?? "—", scores: a.scores!, total: Object.values(a.scores!).reduce((x, y) => x + y, 0), max: Object.keys(a.scores!).length * 10,
          corrected: !!a.supersedesId,
        };
      }),
    juryAuditEntries: await c.audit.countDocuments({ action: { $regex: "jury", $options: "i" } }),
  };
}

export async function assignJury(v: Viewer, juryId: string, nominationId: string) {
  const c = await cols();
  const [j, n] = await Promise.all([c.juryMembers.findOne({ _id: id24(juryId) }), c.nominations.findOne({ _id: id24(nominationId), status: { $ne: "Withdrawn" } })]);
  if (!j || !n) throw notFound("Jury member or nomination not found.");
  if (await c.juryAssignments.findOne({ juryId: j._id, nominationId: n._id, supersedesId: { $in: [null, undefined] } })) throw conflict(`${j.name} is already assigned to this nomination.`);
  await c.juryAssignments.insertOne({ _id: new ObjectId(), juryId: j._id, nominationId: n._id, coiConfirmed: false, recused: false, scores: null, submittedAt: null, assignedBy: v.user._id, createdAt: now(), updatedAt: now() });
  const b = await c.businesses.findOne({ _id: n.businessId }, { projection: { name: 1 } });
  if (j.userId) await notify(j.userId, { kind: "award", title: "New nomination assigned", body: `${b?.name}. Confirm you have no conflict of interest before scoring.`, href: "/dashboard/awards" });
  await audit(v, "Assigned jury", `${b?.name} → ${j.name}`, { targetType: "jury_assignment" });
}

/** Called by the jury member themselves. Once submitted, scores are locked. */
export async function submitEvaluation(v: Viewer, assignmentId: string, input: In<typeof V.evaluationSchema>) {
  const c = await cols();
  const a = await c.juryAssignments.findOne({ _id: id24(assignmentId) });
  if (!a) throw notFound("Assignment not found.");
  const j = await c.juryMembers.findOne({ _id: a.juryId });
  if (!j?.userId || !j.userId.equals(v.user._id)) throw forbidden("Only the assigned jury member can score this nomination.");
  if (a.submittedAt) throw conflict("Scores are locked once submitted. Corrections need an admin with a logged reason.");
  const r = await c.juryAssignments.updateOne({ _id: a._id, submittedAt: null }, { $set: { scores: input.scores, comment: input.comment, coiConfirmed: true, submittedAt: now(), updatedAt: now() } });
  if (!r.modifiedCount) throw conflict("Scores were already submitted.");
  await audit(v, "Jury evaluation submitted", assignmentId, { targetType: "jury_assignment", targetId: assignmentId });
}

/** Corrections never edit the original row: a new evaluation supersedes it, with a reason, and is audit-logged. */
export async function correctEvaluation(v: Viewer, assignmentId: string, input: In<typeof V.evaluationCorrectionSchema>) {
  const c = await cols();
  const a = await c.juryAssignments.findOne({ _id: id24(assignmentId) });
  if (!a?.submittedAt) throw badRequest("Only submitted evaluations can be corrected.");
  const _id = new ObjectId();
  await c.juryAssignments.insertOne({ ...a, _id, scores: input.scores, supersedesId: a._id, correctionReason: input.reason, assignedBy: v.user._id, submittedAt: now(), createdAt: now(), updatedAt: now() });
  await audit(v, "Jury score correction", `${assignmentId} → ${_id.toHexString()}`, { targetType: "jury_assignment", targetId: assignmentId, meta: { reason: input.reason } });
  return { id: _id.toHexString() };
}

// ───────── Mentors
export async function mentorsAdmin() {
  const c = await cols();
  const [ms, open, completed] = await Promise.all([
    c.mentors.find({}).sort({ createdAt: 1 }).toArray(),
    c.mentorship.countDocuments({ status: "Pending" }),
    c.mentorship.aggregate<{ _id: ObjectId; n: number }>([{ $match: { status: "Completed" } }, { $group: { _id: "$mentorId", n: { $sum: 1 } } }]).toArray(),
  ]);
  const done = new Map(completed.map((x) => [x._id.toHexString(), x.n]));
  return {
    openRequests: open,
    mentors: ms.map((m) => ({ id: m._id.toHexString(), slug: m.slug, name: m.name, expertise: m.expertise, availability: m.availability, sessions: m.sessionsBase + (done.get(m._id.toHexString()) ?? 0), verified: m.verification === "verified" })),
  };
}

// ───────── CMS
const contentColl = async (kind: In<typeof V.contentKind>) => {
  const c = await cols();
  return { stories: c.stories, news: c.news, learning: c.learning, pages: c.pages }[kind] as unknown as typeof c.news;
};

export async function listContent() {
  const c = await cols();
  const [stories, news, learning, pages] = await Promise.all([
    c.stories.find({}).sort({ date: -1 }).toArray(),
    c.news.find({}).sort({ date: -1 }).toArray(),
    c.learning.find({}).sort({ createdAt: 1 }).toArray(),
    c.pages.find({}).sort({ createdAt: 1 }).toArray(),
  ]);
  const row = (x: { _id: ObjectId; title: string; slug: string; publish: string; updatedAt: Date }, cat: string, date?: string) => ({ id: x._id.toHexString(), title: x.title, slug: x.slug, date: date ?? x.updatedAt.toISOString().slice(0, 10), cat, status: x.publish });
  return {
    stories: stories.filter((s) => !s.submittedBy || s.publish === "Published").map((s) => row(s, s.category, s.date)),
    news: news.map((n) => row(n, n.category, n.date)),
    learning: learning.map((l) => row(l, l.format)),
    pages: pages.map((p) => row(p, "Page")),
    queue: stories.filter((s) => s.submittedBy && s.publish !== "Published").map((s) => ({ id: s._id.toHexString(), title: s.title, author: `${s.author} (member)`, status: s.publish === "Unpublished" ? "Unpublished" : null })),
  };
}

export async function setContentStatus(v: Viewer, kind: In<typeof V.contentKind>, id: string, status: "Published" | "Draft" | "Unpublished") {
  const coll = await contentColl(kind);
  const doc = await coll.findOneAndUpdate({ _id: id24(id) }, { $set: { publish: status, updatedAt: now() } as never });
  if (!doc) throw notFound("Content not found.");
  await audit(v, `Content → ${status}`, doc.title, { targetType: kind, targetId: id });
  invalidateCatalog();
}

export async function upsertContent(v: Viewer, id: string | null, input: In<typeof V.contentUpsertSchema>) {
  const coll = await contentColl(input.kind);
  const slug = input.slug || slugify(input.title);
  if (await coll.findOne({ slug, ...(id ? { _id: { $ne: id24(id) } } : {}) }, { projection: { _id: 1 } })) throw conflict("That slug is already used.");
  const body = input.body ?? "";
  const common = { title: input.title, slug, publish: input.status, updatedAt: now(), ...(input.seoTitle ? { seoTitle: input.seoTitle } : {}), ...(input.seoDescription ? { seoDescription: input.seoDescription } : {}) };
  if (id) {
    const set: Record<string, unknown> = { ...common };
    if (input.body !== undefined) set.body = input.kind === "stories" ? body.split(/\n{2,}/).filter(Boolean) : body;
    const doc = await coll.findOneAndUpdate({ _id: id24(id) }, { $set: set as never });
    if (!doc) throw notFound("Content not found.");
  } else {
    const _id = new ObjectId();
    const today = todayISO();
    const docs = {
      stories: { _id, ...common, category: "Founder interview", author: v.user.name, date: today, excerpt: body.slice(0, 160), body: body.split(/\n{2,}/).filter(Boolean), minutes: Math.max(1, Math.round(body.split(/\s+/).length / 200)), createdAt: now() },
      news: { _id, ...common, date: today, category: "Announcements", excerpt: body.slice(0, 160), body, createdAt: now() },
      learning: { _id, ...common, topic: "General", format: "Article", minutes: Math.max(1, Math.round(body.split(/\s+/).length / 200)), level: "Beginner", summary: body.slice(0, 160), body, createdAt: now() },
      pages: { _id, ...common, key: slug, body, createdAt: now() },
    }[input.kind];
    await coll.insertOne(docs as never);
    id = _id.toHexString();
  }
  await audit(v, `Content → ${input.status}`, input.title, { targetType: input.kind, targetId: id! });
  invalidateCatalog();
  return { id };
}

// ───────── Audit & settings
type AuditRow = { _id: ObjectId; at: Date; actor: string; action: string; target: string };
const auditOut = (a: AuditRow) => ({ id: a._id.toHexString(), at: a.at.toISOString(), actor: a.actor, action: a.action, target: a.target });

export async function listAudit(q: string, limit = 1000) {
  const { audit: coll } = await cols();
  const filter = q ? { $or: [{ action: { $regex: escapeRe(q), $options: "i" } }, { target: { $regex: escapeRe(q), $options: "i" } }, { actor: { $regex: escapeRe(q), $options: "i" } }] } : {};
  return (await coll.find(filter).sort({ at: -1 }).limit(limit).toArray()).map(auditOut);
}

export async function updateSettings(v: Viewer, patch: Partial<PlatformSettings>) {
  const { settings } = await cols();
  const before = await getSettings();
  for (const [k, val] of Object.entries(patch)) {
    if (!(k in SETTINGS_DEFAULTS) || before[k as keyof PlatformSettings] === val) continue;
    await settings.updateOne({ _id: k }, { $set: { value: val, updatedBy: v.user._id, updatedAt: now() } }, { upsert: true });
    await audit(v, "Platform setting changed", `${k} → ${val}`, { targetType: "setting", targetId: k });
  }
  return getSettings();
}

export function integrationStatus() {
  return [
    ["Database (MongoDB)", process.env.DATABASE_URL ? "Connected" : "Not configured"],
    ["File storage (S3/R2)", storageConfigured() ? "Configured" : "Not connected"],
    ["Email (Resend)", process.env.RESEND_API_KEY ? "Configured" : "Not connected"],
    ["Push notifications (Expo)", pushEnabled() ? "Enabled" : "Off"],
    ["Background jobs", jobsMode() === "queue" ? "Worker / cron" : "Inline (development)"],
    ["Error reporting", process.env.SENTRY_DSN ? "Sentry" : "Server logs only"],
    ["Authentication", "Server sessions (argon2id) + admin 2FA"],
  ] as const;
}

// ───────── CSV reports (server-generated from live data)
const csvCell = (v: unknown) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // neutralise spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
};
export const toCSV = (rows: unknown[][]) => rows.map((r) => r.map(csvCell).join(",")).join("\n");

export async function reportCSV(key: string): Promise<{ name: string; rows: unknown[][] }> {
  const c = await cols();
  const [users, founders, businesses, clubs, institutions] = await Promise.all([
    c.users.find({ status: "Active" }, { projection: { districtId: 1, roles: 1, createdAt: 1 } }).toArray(),
    c.founders.find({}, { projection: { districtId: 1, verification: 1 } }).toArray(),
    c.businesses.find({ deletedAt: { $in: [null, undefined] } }, { projection: { districtId: 1, verification: 1, category: 1 } }).toArray(),
    c.clubs.find({ status: "Active" }).toArray(),
    c.institutions.find({}).toArray(),
  ]);
  const instDistrict = new Map(institutions.map((i) => [i._id.toHexString(), i.districtId]));
  const byDivision = () => [
    ["Division", "Members", "Founders", "Businesses", "Verified businesses", "Clubs"],
    ...divisions.map((dv) => {
      const inDiv = (d?: string) => !!d && divisionOf(d) === dv.id;
      return [dv.name, users.filter((u) => inDiv(u.districtId)).length, founders.filter((f) => inDiv(f.districtId)).length, businesses.filter((b) => inDiv(b.districtId)).length, businesses.filter((b) => inDiv(b.districtId) && b.verification === "verified").length, clubs.filter((cl) => inDiv(instDistrict.get(cl.institutionId.toHexString()))).length];
    }),
  ];
  switch (key) {
    case "district-performance":
      return { name: key, rows: [["District", "Division", "Members", "Founders", "Businesses"], ...districts.map((d) => [d.name, divisions.find((x) => x.id === d.divisionId)?.name, users.filter((u) => u.districtId === d.id).length, founders.filter((f) => f.districtId === d.id).length, businesses.filter((b) => b.districtId === d.id).length])] };
    case "campus-performance": {
      const [members, stalls, reports] = await Promise.all([c.clubMembers.find({}).toArray(), c.marketStalls.find({}).toArray(), c.activityReports.find({}).toArray()]);
      return { name: key, rows: [["Club", "Institution", "Members", "Markets held", "Market sales (BDT)", "Reports submitted"], ...clubs.map((cl) => [cl.name, institutions.find((i) => i._id.equals(cl.institutionId))?.name, cl.membersBase + members.filter((m) => m.clubId.equals(cl._id) && m.status === "Active").length, cl.marketsHeld, stalls.filter((s) => s.clubId.equals(cl._id)).reduce((a, s) => a + (s.sales ?? 0), 0), reports.filter((r) => r.clubId?.equals(cl._id) && r.status !== "Draft").length])] };
    }
    case "event-performance": {
      const [events, regs] = await Promise.all([c.events.find({}).sort({ date: 1 }).toArray(), c.eventRegistrations.find({}).toArray()]);
      return { name: key, rows: [["Event", "Date", "Type", "Capacity", "Registered", "Waitlisted", "Checked in"], ...events.map((e) => { const r = regs.filter((x) => x.eventId.equals(e._id)); return [e.title, e.date, e.type, e.capacity, e.registeredBase + (e.liveRegistered ?? 0), r.filter((x) => x.status === "Waitlisted").length, r.filter((x) => x.attendedAt).length]; })] };
    }
    case "membership-growth": {
      const months = monthLabels(12);
      return { name: key, rows: [["Month", "New members", "New founders", "New students"], ...months.map((m) => { const inM = users.filter((u) => u.createdAt.toISOString().slice(0, 7) === m.key); return [m.key, inM.length, inM.filter((u) => u.roles.includes("founder")).length, inM.filter((u) => u.roles.includes("student")).length]; })] };
    }
    case "founder-ecosystem-growth": {
      const cats = [...new Set(businesses.map((b) => b.category))];
      return { name: key, rows: [["Category", "Businesses", "Verified", "Verification rate %"], ...cats.map((cat) => { const bs = businesses.filter((b) => b.category === cat); const v = bs.filter((b) => b.verification === "verified").length; return [cat, bs.length, v, bs.length ? Math.round((v / bs.length) * 100) : 0]; })] };
    }
    default:
      return { name: key, rows: byDivision() };
  }
}

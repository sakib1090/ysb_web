import "server-only";
import { ObjectId } from "mongodb";
import { daysUntil, todayISO } from "@ysb/shared";
import { cols } from "../db/collections";
import type { BusinessDoc, UserDoc } from "../db/types";
import type { Viewer } from "../auth/session";
import { ticketCode } from "../auth/crypto";
import { badRequest, conflict, forbidden, notFound } from "../http";
import type * as V from "../validators";
import type { z } from "zod";
import { audit, getSettings, notify } from "./platform";
import { invalidateCatalog } from "./catalog";
import { uniqueSlug } from "./auth";
import { userIdForPersonKey } from "./me";

type In<S extends z.ZodType> = z.infer<S>;
const now = () => new Date();
const oidOr404 = (v: string) => {
  if (!ObjectId.isValid(v) || v.length !== 24) throw notFound();
  return new ObjectId(v);
};

// ─────────────── Preferences & profile
export async function updatePreferences(v: Viewer, p: In<typeof V.preferencesSchema>) {
  const { users, sessions } = await cols();
  const set: Record<string, unknown> = { updatedAt: now() };
  if (p.lang) set.locale = p.lang;
  if (p.notifPrefs) for (const [k, val] of Object.entries(p.notifPrefs)) set[`notifPrefs.${k}`] = val;
  if (p.privacy) {
    if (v.user.isMinor && p.privacy.profile === "public") throw forbidden("Profiles of members under 18 can't be public.");
    if (v.user.isMinor && p.privacy.contact) throw forbidden("Contact details of members under 18 are never shared.");
    for (const [k, val] of Object.entries(p.privacy)) set[`privacy.${k}`] = val;
  }
  if (p.pushSearch) set.recentSearches = [p.pushSearch, ...(v.user.recentSearches ?? []).filter((x) => x !== p.pushSearch)].slice(0, 6);
  if (p.clearSearches) set.recentSearches = [];
  await users.updateOne({ _id: v.user._id }, { $set: set });
  if (p.activeRole) {
    if (!v.roles.includes(p.activeRole)) throw forbidden("You don't hold that role.");
    await sessions.updateOne({ _id: v.session._id }, { $set: { activeRole: p.activeRole } });
  }
  if (p.privacy) invalidateCatalog();
}

export async function updateProfile(v: Viewer, p: In<typeof V.profileSchema>) {
  const { users, founders } = await cols();
  const userSet: Partial<UserDoc> & Record<string, unknown> = { updatedAt: now() };
  if (p.headline !== undefined) userSet.headline = p.headline;
  if (p.districtId !== undefined) userSet.districtId = p.districtId;
  if (p.institution !== undefined) userSet.institution = p.institution;
  if (v.user.founderProfileId) {
    await founders.updateOne({ _id: v.user.founderProfileId }, { $set: { ...p, updatedAt: now() } });
  } else {
    for (const k of ["bio", "education", "skills", "interests", "languages"] as const) if (p[k] !== undefined) userSet[`memberProfile.${k}`] = p[k];
  }
  await users.updateOne({ _id: v.user._id }, { $set: userSet });
  invalidateCatalog();
}

// ─────────────── Businesses
export async function editableBusiness(v: Viewer, id: string): Promise<BusinessDoc> {
  const { businesses } = await cols();
  const b = await businesses.findOne({ _id: oidOr404(id), deletedAt: { $in: [null, undefined] } });
  if (!b) throw notFound("Business not found.");
  const isFounder = !!v.user.founderProfileId && b.founderIds.some((f) => f.equals(v.user.founderProfileId!));
  const isOwner = !!b.ownerUserId && b.ownerUserId.equals(v.user._id);
  if (!isFounder && !isOwner) throw forbidden("You can only edit businesses you founded.");
  return b;
}

export async function createBusiness(v: Viewer, input: In<typeof V.businessCreateSchema>) {
  if (!v.user.founderProfileId) throw forbidden("Create your founder profile first.");
  const { businesses } = await cols();
  const _id = new ObjectId();
  const doc: BusinessDoc = {
    _id, slug: await uniqueSlug(input.name, "businesses"), name: input.name, tagline: input.tagline, description: input.description, category: input.category,
    industry: input.category, model: input.model, stage: input.stage, districtId: input.districtId, founded: input.founded, founderIds: [v.user.founderProfileId],
    ownerUserId: v.user._id, team: [], products: input.products, targetMarket: input.targetMarket ?? "", achievements: [], verification: "pending",
    website: input.website || undefined, featured: false, createdAt: now(), updatedAt: now(),
  };
  await businesses.insertOne(doc);
  await notify(v.user._id, { kind: "verification", title: `${input.name} created`, body: "Submitted for business verification. A verified badge appears only after admin approval.", href: "/dashboard/businesses" });
  invalidateCatalog();
  return { id: _id.toHexString(), slug: doc.slug };
}

export async function updateBusiness(v: Viewer, id: string, patch: In<typeof V.businessUpdateSchema>) {
  const b = await editableBusiness(v, id);
  const { businesses } = await cols();
  const set: Record<string, unknown> = { ...patch, updatedAt: now() };
  if (patch.category && !patch.industry) set.industry = patch.category;
  if (patch.website === "") set.website = null;
  await businesses.updateOne({ _id: b._id }, { $set: set });
  invalidateCatalog();
}

export async function addTeamMember(v: Viewer, id: string, m: { name: string; role: string }) {
  const b = await editableBusiness(v, id);
  if (b.team.length >= 100) throw badRequest("A business can list up to 100 team members.");
  if (b.team.some((t) => t.name.toLowerCase() === m.name.toLowerCase())) throw conflict(`${m.name} is already on the team.`);
  const { businesses } = await cols();
  await businesses.updateOne({ _id: b._id }, { $push: { team: m }, $set: { updatedAt: now() } });
  invalidateCatalog();
}

export async function removeTeamMember(v: Viewer, id: string, name: string) {
  const b = await editableBusiness(v, id);
  const { businesses } = await cols();
  await businesses.updateOne({ _id: b._id }, { $pull: { team: { name } }, $set: { updatedAt: now() } });
  invalidateCatalog();
}

// ─────────────── Networking
async function targetUser(personKey: string): Promise<UserDoc> {
  const uid = await userIdForPersonKey(personKey);
  const { users } = await cols();
  const u = uid ? await users.findOne({ _id: uid, status: "Active" }) : null;
  if (!u) throw notFound("Member not found.");
  return u;
}

async function isVerifiedMember(u: UserDoc) {
  const { founders, mentors } = await cols();
  const [f, m] = await Promise.all([
    u.founderProfileId ? founders.findOne({ _id: u.founderProfileId }, { projection: { verification: 1 } }) : null,
    u.mentorProfileId ? mentors.findOne({ _id: u.mentorProfileId }, { projection: { verification: 1 } }) : null,
  ]);
  return f?.verification === "verified" || m?.verification === "verified" || u.roles.includes("national_admin");
}

export async function connect(v: Viewer, personKey: string, note?: string) {
  const t = await targetUser(personKey);
  if (t._id.equals(v.user._id)) throw badRequest("You can't connect with yourself.");
  if (t.isMinor && !v.user.isMinor) throw forbidden("Adults can't send connection requests to members under 18. Reach them through their institution or club.");
  const { connections } = await cols();
  const policy = t.privacy?.connections ?? "everyone";
  if (policy === "none") throw forbidden("This member isn't accepting connection requests.");
  if (policy === "verified" && !(await isVerifiedMember(v.user))) throw forbidden("This member accepts requests from verified members only.");

  const reverse = await connections.findOne({ requesterId: t._id, addresseeId: v.user._id });
  if (reverse?.status === "pending") return respond(v, personKey, true); // they already asked — accept
  if (reverse?.status === "accepted") return;
  const mine = await connections.findOne({ requesterId: v.user._id, addresseeId: t._id });
  if (mine?.status === "accepted" || mine?.status === "pending") return;
  if (mine?.status === "rejected") return; // never reveal a rejection; don't re-notify
  if (mine) await connections.updateOne({ _id: mine._id }, { $set: { status: "pending", note, updatedAt: now(), respondedAt: null } });
  else await connections.insertOne({ _id: new ObjectId(), requesterId: v.user._id, addresseeId: t._id, status: "pending", note, createdAt: now(), updatedAt: now() });
  await notify(t._id, { kind: "connection", title: `${v.user.name} wants to connect`, body: note ? `“${note.slice(0, 140)}”` : "Review the request in your network inbox.", href: "/dashboard/network" });
}

export async function cancelConnect(v: Viewer, personKey: string) {
  const t = await targetUser(personKey);
  const { connections } = await cols();
  await connections.updateOne({ requesterId: v.user._id, addresseeId: t._id, status: "pending" }, { $set: { status: "cancelled", updatedAt: now() } });
}

export async function removeConnection(v: Viewer, personKey: string) {
  const t = await targetUser(personKey);
  const { connections } = await cols();
  await connections.deleteMany({ status: "accepted", $or: [{ requesterId: v.user._id, addresseeId: t._id }, { requesterId: t._id, addresseeId: v.user._id }] });
}

export async function respond(v: Viewer, personKey: string, accept: boolean) {
  const t = await targetUser(personKey);
  const { connections } = await cols();
  const r = await connections.findOneAndUpdate(
    { requesterId: t._id, addresseeId: v.user._id, status: "pending" },
    { $set: { status: accept ? "accepted" : "rejected", respondedAt: now(), updatedAt: now() } },
  );
  if (!r) throw notFound("That request is no longer pending.");
  if (accept) await notify(t._id, { kind: "connection", title: `${v.user.name} accepted your connection`, body: "You can now send collaboration requests.", href: "/dashboard/network" });
}

export async function setFollow(v: Viewer, personKey: string, follow: boolean) {
  const t = await targetUser(personKey);
  if (t._id.equals(v.user._id)) throw badRequest("You can't follow yourself.");
  const { follows } = await cols();
  if (follow) await follows.updateOne({ followerId: v.user._id, followeeId: t._id }, { $setOnInsert: { _id: new ObjectId(), createdAt: now() } }, { upsert: true });
  else await follows.deleteOne({ followerId: v.user._id, followeeId: t._id });
}

export async function collaborate(v: Viewer, input: In<typeof V.collaborationSchema>) {
  const t = await targetUser(input.toFounderId);
  if (t._id.equals(v.user._id)) throw badRequest("You can't send a request to yourself.");
  if (t.isMinor && !v.user.isMinor) throw forbidden("Adults can't contact members under 18 directly.");
  const { collaborations } = await cols();
  await collaborations.insertOne({ _id: new ObjectId(), fromId: v.user._id, toId: t._id, kind: input.kind, message: input.message, status: "pending", createdAt: now(), updatedAt: now() });
  await notify(t._id, { kind: "connection", title: `Collaboration request: ${input.kind}`, body: `${v.user.name}: “${input.message.slice(0, 140)}”`, href: "/dashboard/network" });
}

export async function requestIntro(v: Viewer, input: In<typeof V.introSchema>) {
  const settings = await getSettings();
  if (!settings.investorVis) throw forbidden("Investor discovery is currently turned off.");
  const { businesses, founders, introRequests } = await cols();
  const b = await businesses.findOne({ _id: oidOr404(input.businessId), verification: "verified" });
  if (!b) throw notFound("Only verified businesses accept intro requests.");
  await introRequests.insertOne({ _id: new ObjectId(), investorId: v.user._id, businessId: b._id, note: input.note, status: "pending", createdAt: now(), updatedAt: now() });
  const fs = await founders.find({ _id: { $in: b.founderIds } }, { projection: { userId: 1 } }).toArray();
  for (const f of fs) await notify(f.userId, { kind: "connection", title: `Introduction request for ${b.name}`, body: `An investor on YSB asked for an introduction. Your details are shared only if you accept.`, href: "/dashboard/network" });
}

export async function report(v: Viewer | null, input: In<typeof V.reportSchema>) {
  const { reports } = await cols();
  const safeguarding = input.reason.startsWith("Safeguarding");
  const doc = {
    _id: new ObjectId(), reporterId: v?.user._id ?? null, subjectType: input.subjectType, subjectId: input.subjectId, subject: input.subject, reason: input.reason,
    detail: input.detail, safeguarding, status: "Open" as const, reporters: 1, createdAt: now(), updatedAt: now(),
  };
  await reports.insertOne(doc);
  if (safeguarding) {
    await audit(v, "Safeguarding report escalated", input.subject, { targetType: "report", targetId: doc._id.toHexString() });
    const { openCase } = await import("./safeguarding");
    await openCase(doc);
  }
}

// ─────────────── Events
export async function registerEvent(v: Viewer, slug: string, input: In<typeof V.eventRegisterSchema>) {
  const { events, eventRegistrations } = await cols();
  const e = await events.findOne({ slug, status: "Published" });
  if (!e) throw notFound("Event not found.");
  if (daysUntil(e.date) < 0) throw badRequest("This event has ended.");
  if (daysUntil(e.deadline) < 0) throw badRequest("Registration closed on the deadline.");
  if (e.teamRegistration && !input.team?.trim()) throw badRequest("Enter your team or venture name.", { team: "Required" });
  if (v.user.isMinor && e.mode !== "Online" && !v.user.guardianConsentAt) throw forbidden("In-person events need your parent or guardian's consent first. We've emailed them a consent link.");

  const existing = await eventRegistrations.findOne({ eventId: e._id, userId: v.user._id });
  if (existing && existing.status !== "Cancelled") throw conflict("You're already registered for this event.");

  // Atomically claim a seat; if none is left, join the waitlist.
  const seat = await events.findOneAndUpdate(
    { _id: e._id, $expr: { $lt: [{ $add: ["$registeredBase", { $ifNull: ["$liveRegistered", 0] }] }, "$capacity"] } },
    { $inc: { liveRegistered: 1 } },
  );
  const status = seat ? "Registered" : "Waitlisted";
  try {
    if (existing) {
      await eventRegistrations.updateOne({ _id: existing._id }, { $set: { status, team: input.team, guardianConsent: !!v.user.guardianConsentAt, updatedAt: now(), attendedAt: null } });
    } else {
      await eventRegistrations.insertOne({ _id: new ObjectId(), eventId: e._id, userId: v.user._id, status, team: input.team, guardianConsent: !!v.user.guardianConsentAt, ticketCode: ticketCode(), attendedAt: null, createdAt: now(), updatedAt: now() });
    }
  } catch (err) {
    if (seat) await events.updateOne({ _id: e._id }, { $inc: { liveRegistered: -1 } });
    throw err;
  }
  await notify(v.user._id, {
    kind: "event",
    title: status === "Waitlisted" ? `Waitlisted: ${e.title}` : `Registered: ${e.title}`,
    body: status === "Waitlisted" ? "You'll be notified if a seat opens." : "Your ticket is in your dashboard.",
    href: `/events/${e.slug}`,
  });
  invalidateCatalog();
  return { status };
}

export async function cancelEvent(v: Viewer, slug: string) {
  const { events, eventRegistrations } = await cols();
  const e = await events.findOne({ slug });
  if (!e) throw notFound("Event not found.");
  const r = await eventRegistrations.findOneAndUpdate({ eventId: e._id, userId: v.user._id, status: { $ne: "Cancelled" } }, { $set: { status: "Cancelled", updatedAt: now() } });
  if (!r) throw notFound("You're not registered for this event.");
  if (r.status === "Registered") {
    // Promote the earliest waitlisted member into the released seat, otherwise release it.
    const next = await eventRegistrations.findOneAndUpdate({ eventId: e._id, status: "Waitlisted" }, { $set: { status: "Registered", updatedAt: now() } }, { sort: { createdAt: 1 } });
    if (next) await notify(next.userId, { kind: "event", title: `A seat opened: ${e.title}`, body: "You've moved from the waitlist to registered.", href: `/events/${e.slug}` });
    else await events.updateOne({ _id: e._id, liveRegistered: { $gt: 0 } }, { $inc: { liveRegistered: -1 } });
  }
  invalidateCatalog();
}

// ─────────────── Mentorship
export async function requestMentorship(v: Viewer, input: In<typeof V.mentorshipRequestSchema>) {
  const { mentors, mentorship } = await cols();
  const m = await mentors.findOne({ _id: oidOr404(input.mentorId) });
  if (!m) throw notFound("Mentor not found.");
  if (m.userId.equals(v.user._id)) throw badRequest("You can't request mentorship from yourself.");
  if (m.availability === "paused") throw forbidden(`${m.name} isn't accepting requests right now.`);
  if (m.topics.length && !m.topics.includes(input.topic)) throw badRequest("Choose one of the mentor's topics.", { topic: "Choose a listed topic" });
  if (await mentorship.findOne({ mentorId: m._id, menteeUserId: v.user._id, status: { $in: ["Pending", "Accepted", "Scheduled"] } })) throw conflict("You already have an open request with this mentor.");
  await mentorship.insertOne({
    _id: new ObjectId(), mentorId: m._id, menteeUserId: v.user._id, fromName: v.user.name, fromFounderId: v.user.founderProfileId ?? null, topic: input.topic, message: input.message,
    status: "Pending", created: todayISO(), createdAt: now(), updatedAt: now(),
  });
  await notify(m.userId, { kind: "mentorship", title: `New mentorship request from ${v.user.name}`, body: `Topic: ${input.topic}`, href: "/dashboard/requests" });
  await notify(v.user._id, { kind: "mentorship", title: `Request sent to ${m.name}`, body: "Mentors choose whether to accept based on availability.", href: "/dashboard/mentorship" });
}

const MENTOR_TRANSITIONS: Record<string, string[]> = { Accepted: ["Pending"], Declined: ["Pending", "Accepted"], Scheduled: ["Pending", "Accepted", "Scheduled"], Completed: ["Scheduled"] };

export async function updateMentorship(v: Viewer, id: string, input: In<typeof V.mentorshipUpdateSchema>) {
  const { mentorship, mentors } = await cols();
  const r = await mentorship.findOne({ _id: oidOr404(id) });
  if (!r) throw notFound("Request not found.");
  const isMentee = r.menteeUserId.equals(v.user._id);
  const isMentor = !!v.user.mentorProfileId && r.mentorId.equals(v.user.mentorProfileId);
  if (input.status === "Withdrawn") {
    if (!isMentee) throw forbidden();
    if (r.status !== "Pending") throw badRequest("Only pending requests can be withdrawn.");
  } else {
    if (!isMentor) throw forbidden("Only the mentor can respond to this request.");
    if (!MENTOR_TRANSITIONS[input.status]?.includes(r.status)) throw badRequest(`Can't move a ${r.status.toLowerCase()} request to ${input.status.toLowerCase()}.`);
    if (input.status === "Scheduled" && !input.slot) throw badRequest("Choose a slot.", { slot: "Required" });
  }
  await mentorship.updateOne({ _id: r._id }, { $set: { status: input.status, ...(input.slot ? { slot: input.slot } : {}), updatedAt: now() } });
  if (isMentor) {
    const m = await mentors.findOne({ _id: r.mentorId }, { projection: { name: 1 } });
    const msg: Record<string, [string, string]> = {
      Accepted: [`${m?.name} accepted your request`, "They'll propose a session time."],
      Scheduled: [`Session scheduled with ${m?.name}`, input.slot ?? ""],
      Declined: [`${m?.name} can't take this on right now`, "Try another mentor with matching expertise."],
      Completed: [`Session with ${m?.name} completed`, "Leave feedback to help mentors improve."],
    };
    const [title, body] = msg[input.status] ?? ["Mentorship updated", ""];
    await notify(r.menteeUserId, { kind: "mentorship", title, body, href: "/dashboard/mentorship" });
    if (input.status === "Completed") invalidateCatalog();
  }
}

export async function mentorshipFeedback(v: Viewer, id: string, input: In<typeof V.mentorshipFeedbackSchema>) {
  const { mentorship } = await cols();
  const r = await mentorship.findOneAndUpdate({ _id: oidOr404(id), menteeUserId: v.user._id, status: "Completed", feedback: { $in: [null, undefined] } }, { $set: { feedback: { ...input, at: now() }, updatedAt: now() } });
  if (!r) throw badRequest("Feedback can be given once, after a completed session.");
}

export async function updateMentorProfile(v: Viewer, input: In<typeof V.mentorProfileSchema>) {
  if (!v.user.mentorProfileId) throw forbidden("You don't have a mentor profile.");
  const { mentors } = await cols();
  await mentors.updateOne({ _id: v.user.mentorProfileId }, { $set: { ...input, updatedAt: now() } });
  invalidateCatalog();
}

// ─────────────── Opportunities, learning, ideas
async function opportunityBySlug(slug: string) {
  const { opportunities } = await cols();
  const o = await opportunities.findOne({ slug, publish: "Published" });
  if (!o) throw notFound("Opportunity not found.");
  return o;
}

export async function setOpportunitySaved(v: Viewer, slug: string, saved: boolean) {
  const o = await opportunityBySlug(slug);
  const { opportunityTracks } = await cols();
  await opportunityTracks.updateOne({ userId: v.user._id, opportunityId: o._id }, { $set: { saved, updatedAt: now() }, $setOnInsert: { _id: new ObjectId(), createdAt: now() } }, { upsert: true });
}

export async function setOpportunityApplied(v: Viewer, slug: string, status: string) {
  const o = await opportunityBySlug(slug);
  if (o.status === "Closed") throw badRequest("Applications are closed.");
  const { opportunityTracks } = await cols();
  await opportunityTracks.updateOne(
    { userId: v.user._id, opportunityId: o._id },
    { $set: { appStatus: status, updatedAt: now() }, $setOnInsert: { _id: new ObjectId(), createdAt: now(), saved: false } },
    { upsert: true },
  );
}

export async function setLesson(v: Viewer, slug: string, lesson: number, done: boolean) {
  const { learning, courseProgress } = await cols();
  const r = await learning.findOne({ slug, publish: "Published" });
  if (!r?.lessons) throw notFound("Course not found.");
  if (lesson > r.lessons) throw badRequest("No such lesson.");
  const update = done ? { $addToSet: { completed: lesson } } : { $pull: { completed: lesson } };
  const doc = await courseProgress.findOneAndUpdate(
    { userId: v.user._id, resourceSlug: slug },
    { ...update, $set: { updatedAt: now() }, $setOnInsert: { _id: new ObjectId(), createdAt: now() } },
    { upsert: true, returnDocument: "after" },
  );
  const complete = (doc?.completed.length ?? 0) >= r.lessons;
  await courseProgress.updateOne({ _id: doc!._id }, { $set: { completedAt: complete ? (doc?.completedAt ?? now()) : null } });
}

export async function addIdea(v: Viewer, input: In<typeof V.ideaSchema>) {
  const { ideas } = await cols();
  if ((await ideas.countDocuments({ userId: v.user._id })) >= 200) throw badRequest("You've reached the limit of 200 ideas.");
  const _id = new ObjectId();
  await ideas.insertOne({ _id, userId: v.user._id, ...input, created: todayISO(), createdAt: now(), updatedAt: now() });
  return { id: _id.toHexString() };
}

export async function removeIdea(v: Viewer, id: string) {
  const { ideas } = await cols();
  const r = await ideas.deleteOne({ _id: oidOr404(id), userId: v.user._id });
  if (!r.deletedCount) throw notFound("Idea not found.");
}

// ─────────────── Awards
export async function submitNomination(v: Viewer, input: In<typeof V.nominationSchema>) {
  const { awardCategories, awardEditions, businesses, nominations } = await cols();
  const cat = await awardCategories.findOne({ key: input.categoryId });
  if (!cat) throw badRequest("Choose an award category.", { categoryId: "Choose a category" });
  const edition = await awardEditions.findOne({ year: cat.editionYear });
  const closes = edition?.timeline.find((t) => /close/i.test(t.label))?.date;
  if (closes && daysUntil(closes) < 0) throw forbidden("Nominations for this edition have closed.");
  if (!v.user.founderProfileId) throw forbidden("Only founders can nominate their businesses.");
  const b = await businesses.findOne({ _id: oidOr404(input.businessId), founderIds: v.user.founderProfileId });
  if (!b) throw forbidden("You can only nominate a business you founded.");
  const _id = new ObjectId();
  await nominations.insertOne({
    _id, categoryKey: cat.key, businessId: b._id, founderId: v.user.founderProfileId, nominatorUserId: v.user._id, statement: input.statement, coi: true,
    status: "Submitted", submitted: todayISO(), createdAt: now(), updatedAt: now(),
  });
  await notify(v.user._id, { kind: "award", title: "Award nomination submitted", body: "Next step: eligibility check by the awards secretariat.", href: "/dashboard/awards" });
  return { id: _id.toHexString() };
}

export async function withdrawNomination(v: Viewer, id: string) {
  const { nominations } = await cols();
  const r = await nominations.findOneAndUpdate(
    { _id: oidOr404(id), nominatorUserId: v.user._id, status: { $in: ["Draft", "Submitted", "Eligibility check", "Under review"] } },
    { $set: { status: "Withdrawn", updatedAt: now() } },
  );
  if (!r) throw badRequest("This nomination can no longer be withdrawn.");
}

// ─────────────── Campus
export async function submitCampusApplication(v: Viewer | null, input: In<typeof V.campusApplicationSchema>) {
  const settings = await getSettings();
  if ((input.type === "School" || input.minorsInvolved) && !settings.schools) throw forbidden("School-level clubs are not being accepted right now.");
  const { campusApplications } = await cols();
  const _id = new ObjectId();
  await campusApplications.insertOne({ _id, ...input, status: "Submitted", created: todayISO(), submittedBy: v?.user._id ?? null, createdAt: now(), updatedAt: now() });
  if (v) await notify(v.user._id, { kind: "campus", title: `${input.clubName}: application received`, body: "A YSB admin will review it. Approval usually takes 2–3 weeks.", href: "/campus" });
  return { id: _id.toHexString() };
}

export async function joinClub(v: Viewer, clubId: string) {
  const { clubs, clubMembers, users } = await cols();
  const club = await clubs.findOne({ _id: oidOr404(clubId), status: "Active" });
  if (!club) throw notFound("Club not found.");
  if (await clubMembers.findOne({ clubId: club._id, userId: v.user._id })) throw conflict("You've already asked to join this club.");
  await clubMembers.insertOne({ _id: new ObjectId(), clubId: club._id, userId: v.user._id, name: v.user.name, dept: "", year: "", status: "Pending", createdAt: now(), updatedAt: now() });
  const managers = await users.find({ clubId: club._id, roles: { $in: ["club_admin", "faculty"] } }, { projection: { _id: 1 } }).toArray();
  for (const m of managers) await notify(m._id, { kind: "campus", title: `${v.user.name} asked to join ${club.name}`, body: "Approve or decline in Members.", href: "/dashboard/club/members" });
}

// ─────────────── Notifications
export async function markRead(v: Viewer, id: string | "all") {
  const { notifications } = await cols();
  if (id === "all") await notifications.updateMany({ userId: v.user._id, readAt: null }, { $set: { readAt: now() } });
  else await notifications.updateOne({ _id: oidOr404(id), userId: v.user._id }, { $set: { readAt: now() } });
}

// ─────────────── Tickets
export async function ticketFor(v: Viewer, slug: string) {
  const { events, eventRegistrations } = await cols();
  const e = await events.findOne({ slug });
  if (!e) throw notFound();
  const r = await eventRegistrations.findOne({ eventId: e._id, userId: v.user._id, status: { $ne: "Cancelled" } });
  if (!r) throw notFound("No ticket for this event.");
  return { code: r.ticketCode, status: r.status, event: { title: e.title, date: e.date, time: e.time }, holder: v.user.name };
}

// ─────────────── Export (data portability)
export async function exportMyData(v: Viewer) {
  const c = await cols();
  const uid = v.user._id;
  const strip = <T extends { passwordHash?: unknown }>(u: T) => ({ ...u, passwordHash: undefined });
  const [founder, businesses, regs, mentorship, ideas, notes, conns] = await Promise.all([
    v.user.founderProfileId ? c.founders.findOne({ _id: v.user.founderProfileId }) : null,
    v.user.founderProfileId ? c.businesses.find({ founderIds: v.user.founderProfileId }).toArray() : [],
    c.eventRegistrations.find({ userId: uid }).toArray(),
    c.mentorship.find({ menteeUserId: uid }).toArray(),
    c.ideas.find({ userId: uid }).toArray(),
    c.notifications.find({ userId: uid }).toArray(),
    c.connections.find({ $or: [{ requesterId: uid }, { addresseeId: uid }] }).toArray(),
  ]);
  return { exportedAt: now().toISOString(), account: strip(v.user), founderProfile: founder, businesses, eventRegistrations: regs, mentorshipRequests: mentorship, ideas, notifications: notes, connections: conns };
}

// ─────────────── Profile views (simple monthly counter)
export async function recordProfileView(founderKey: string, who: string, viewerFounderId?: string) {
  const { founders, profileViews } = await cols();
  const f = ObjectId.isValid(founderKey) && founderKey.length === 24 ? await founders.findOne({ _id: new ObjectId(founderKey) }, { projection: { _id: 1 } }) : await founders.findOne({ slug: founderKey }, { projection: { _id: 1 } });
  if (!f || f._id.toHexString() === viewerFounderId) return;
  const { hit } = await import("../auth/rate-limit");
  if (!(await hit(`view:${f._id.toHexString()}:${who}`, 1, 6 * 3600)).ok) return;
  await profileViews.updateOne({ founderId: f._id, month: new Date().toISOString().slice(0, 7) }, { $inc: { count: 1 }, $setOnInsert: { _id: new ObjectId() } }, { upsert: true });
}

// ─────────────── Public forms
export async function contactMessage(v: Viewer | null, input: In<typeof V.contactSchema>) {
  const { contactMessages } = await cols();
  await contactMessages.insertOne({ _id: new ObjectId(), ...input, userId: v?.user._id ?? null, status: "New", createdAt: now() });
  if (input.topic === "Safeguarding concern") await audit(v, "Safeguarding contact received", input.name, { targetType: "contact" });
}

export async function subscribeNewsletter(email: string) {
  const { newsletter } = await cols();
  await newsletter.updateOne({ email }, { $setOnInsert: { _id: new ObjectId(), createdAt: now() }, $set: { unsubscribedAt: null } }, { upsert: true });
}

import "server-only";
import { ObjectId } from "mongodb";
import { districtById, districts, type Founder, type Me, type MeState } from "@ysb/shared";
import { cols } from "../db/collections";
import type { UserDoc } from "../db/types";
import type { Viewer } from "../auth/session";
import { founderOut, hex, notificationOut } from "./serialize";

export const CLUB_MANAGER_ROLES = ["club_admin", "faculty", "ambassador"] as const;

export function meOut(u: UserDoc, extra: { verification?: Me["verification"] } = {}): Me {
  return {
    id: u._id.toHexString(),
    name: u.name,
    email: u.email,
    roles: u.roles,
    headline: u.headline,
    districtId: u.districtId,
    founderId: hex(u.founderProfileId),
    mentorId: hex(u.mentorProfileId),
    clubId: hex(u.clubId),
    institution: u.institution,
    isMinor: u.isMinor,
    emailVerified: !!u.emailVerifiedAt,
    onboarded: u.onboarded,
    ...extra,
  };
}

/** Map user ids to the key the UI uses for people: their founder-profile id when they have one, else their user id. */
export async function personKeys(userIds: ObjectId[]) {
  const { users, founders } = await cols();
  const uniq = [...new Map(userIds.map((i) => [i.toHexString(), i])).values()];
  const [us, fs] = await Promise.all([
    users.find({ _id: { $in: uniq } }, { projection: { name: 1, headline: 1, districtId: 1, privacy: 1, founderProfileId: 1, createdAt: 1 } }).toArray(),
    founders.find({ userId: { $in: uniq } }).toArray(),
  ]);
  const fByUser = new Map(fs.map((f) => [f.userId.toHexString(), f]));
  const key = new Map<string, string>();
  const people: Founder[] = [];
  for (const u of us) {
    const f = fByUser.get(u._id.toHexString());
    const k = f ? f._id.toHexString() : u._id.toHexString();
    key.set(u._id.toHexString(), k);
    // A stub profile so the network UI can render people who are not in the public directory.
    people.push(
      f
        ? founderOut(f, [], { showEducation: u.privacy?.education !== false, showBusinesses: false })
        : {
            id: k, slug: "", name: u.name, headline: u.headline || "YSB member", bio: "", districtId: u.districtId, institution: "", education: "",
            founderType: "Student founder", skills: [], interests: [], languages: [], businessIds: [], achievements: [], verification: "not_submitted",
            joined: u.createdAt.toISOString().slice(0, 10),
          },
    );
  }
  return { key, people };
}

/** Resolve a UI person key (founder-profile id or user id) to a user id. */
export async function userIdForPersonKey(k: string): Promise<ObjectId | null> {
  if (!ObjectId.isValid(k) || k.length !== 24) return null;
  const id = new ObjectId(k);
  const { founders, users } = await cols();
  const f = await founders.findOne({ _id: id }, { projection: { userId: 1 } });
  if (f) return f.userId;
  const u = await users.findOne({ _id: id }, { projection: { _id: 1 } });
  return u?._id ?? null;
}

export function areaDistricts(user: UserDoc, role: "district_coord" | "division_coord"): string[] {
  const scoped = user.scopes.find((s) => s.role === role);
  if (role === "district_coord") return [scoped?.scopeId ?? user.districtId];
  const divisionId = scoped?.scopeId ?? districtById(user.districtId)?.divisionId;
  return districts.filter((d) => d.divisionId === divisionId).map((d) => d.id);
}

export async function composeState(v: Viewer): Promise<MeState> {
  const c = await cols();
  const u = v.user;
  const uid = u._id;
  const isClubManager = u.roles.some((r) => (CLUB_MANAGER_ROLES as readonly string[]).includes(r));
  const isCoordinator = u.roles.includes("district_coord") || u.roles.includes("division_coord");

  const [conns, follows, regs, myRequests, mentorRequests, tracks, noms, apps, joins, ideas, notes, progress, saved, mentorProfile, founderProfile] = await Promise.all([
    c.connections.find({ $or: [{ requesterId: uid }, { addresseeId: uid }] }).toArray(),
    c.follows.find({ followerId: uid }).toArray(),
    c.eventRegistrations.find({ userId: uid }).toArray(),
    c.mentorship.find({ menteeUserId: uid }).sort({ createdAt: -1 }).toArray(),
    u.mentorProfileId ? c.mentorship.find({ mentorId: u.mentorProfileId }).sort({ createdAt: -1 }).toArray() : Promise.resolve([]),
    c.opportunityTracks.find({ userId: uid }).toArray(),
    c.nominations.find({ nominatorUserId: uid, status: { $ne: "Withdrawn" } }).sort({ createdAt: 1 }).toArray(),
    c.campusApplications.find({ submittedBy: uid }).sort({ createdAt: -1 }).toArray(),
    c.clubMembers.find({ userId: uid }).toArray(),
    c.ideas.find({ userId: uid }).sort({ createdAt: -1 }).toArray(),
    c.notifications.find({ userId: uid }).sort({ createdAt: -1 }).limit(100).toArray(),
    c.courseProgress.find({ userId: uid }).toArray(),
    c.savedProfiles.find({ userId: uid }).toArray(),
    u.mentorProfileId ? c.mentors.findOne({ _id: u.mentorProfileId }) : Promise.resolve(null),
    u.founderProfileId ? c.founders.findOne({ _id: u.founderProfileId }, { projection: { verification: 1 } }) : Promise.resolve(null),
  ]);

  // People referenced by connections and requests.
  const others = conns.map((x) => (x.requesterId.equals(uid) ? x.addresseeId : x.requesterId));
  const followees = follows.map((f) => f.followeeId);
  const mentees = mentorRequests.map((r) => r.menteeUserId);
  const { key, people } = await personKeys([...others, ...followees, ...mentees, ...(u.founderProfileId ? [uid] : [])]);
  const k = (id: ObjectId) => key.get(id.toHexString()) ?? id.toHexString();

  const connections: MeState["connections"] = {};
  const incoming: MeState["incoming"] = [];
  for (const x of conns) {
    const mine = x.requesterId.equals(uid);
    const other = k(mine ? x.addresseeId : x.requesterId);
    if (mine) {
      if (x.status !== "rejected") connections[other] = x.status; // the requester never learns of a rejection
    } else {
      if (x.status === "accepted") connections[other] = "accepted";
      if (x.status === "pending" || x.status === "accepted" || x.status === "rejected") incoming.push({ founderId: other, note: x.note ?? "", status: x.status });
    }
  }

  // Events
  const eventIds = regs.map((r) => r.eventId);
  const evs = await c.events.find({ _id: { $in: eventIds } }, { projection: { slug: 1 } }).toArray();
  const slugOf = new Map(evs.map((e) => [e._id.toHexString(), e.slug]));
  const eventRegs: MeState["eventRegs"] = {};
  for (const r of regs) {
    const slug = slugOf.get(r.eventId.toHexString());
    if (slug) eventRegs[slug] = { status: r.status, team: r.team, at: r.createdAt.toISOString(), attended: !!r.attendedAt, ticketCode: r.status === "Cancelled" ? undefined : r.ticketCode };
  }

  // Opportunities
  const opps = await c.opportunities.find({ _id: { $in: tracks.map((t) => t.opportunityId) } }, { projection: { slug: 1 } }).toArray();
  const oppSlug = new Map(opps.map((o) => [o._id.toHexString(), o.slug]));
  const savedOpps: string[] = [];
  const oppApplied: Record<string, string> = {};
  for (const t of tracks) {
    const s = oppSlug.get(t.opportunityId.toHexString());
    if (!s) continue;
    if (t.saved) savedOpps.push(s);
    if (t.appStatus) oppApplied[s] = t.appStatus;
  }

  // Mentorship (as mentee and as mentor)
  const myFounderKey = u.founderProfileId?.toHexString() ?? uid.toHexString();
  const mentorship = [...myRequests, ...mentorRequests.filter((r) => !r.menteeUserId.equals(uid))].map((r) => ({
    id: r._id.toHexString(),
    mentorId: r.mentorId.toHexString(),
    fromName: r.fromName,
    fromId: r.menteeUserId.equals(uid) ? myFounderKey : k(r.menteeUserId),
    topic: r.topic,
    message: r.message,
    status: r.status,
    created: r.created,
    slot: r.slot,
    feedbackGiven: !!r.feedback,
  }));

  // Club context
  let members: MeState["members"] = [];
  let market: MeState["market"] = [];
  let reports: MeState["reports"] = [];
  if (u.clubId) {
    const stallsPeriod = await c.marketStalls.find({ clubId: u.clubId }).sort({ period: -1 }).limit(1).next();
    const period = stallsPeriod?.period ?? new Date().toISOString().slice(0, 7);
    const [ms, st] = await Promise.all([
      isClubManager ? c.clubMembers.find({ clubId: u.clubId }).sort({ createdAt: 1 }).toArray() : Promise.resolve([]),
      c.marketStalls.find({ clubId: u.clubId, period }).sort({ createdAt: 1 }).toArray(),
    ]);
    members = ms.map((m) => ({ id: m._id.toHexString(), name: m.name, dept: m.dept, year: m.year, status: m.status, role: m.role }));
    market = st.map((m) => ({ id: m._id.toHexString(), venture: m.venture, owner: m.owner, product: m.product, status: m.status, sales: m.sales }));
    if (isClubManager) reports = (await c.activityReports.find({ clubId: u.clubId }).sort({ created: -1 }).toArray()).map((r) => ({ id: r._id.toHexString(), title: r.title, period: r.period, status: r.status, created: r.created }));
  }
  if (isCoordinator) {
    const role = v.activeRole === "division_coord" || !u.roles.includes("district_coord") ? "division_coord" : "district_coord";
    const area = areaDistricts(u, role);
    const rs = await c.activityReports.find({ districtId: { $in: area }, status: { $in: ["Submitted", "Reviewed"] } }).sort({ created: -1 }).toArray();
    const seen = new Set(reports.map((r) => r.id));
    reports = [...reports, ...rs.filter((r) => !seen.has(r._id.toHexString())).map((r) => ({ id: r._id.toHexString(), title: r.title, period: r.period, status: r.status, created: r.created }))];
  }

  return {
    me: meOut(u, { verification: founderProfile?.verification }),
    activeRole: v.activeRole,
    lang: u.locale,
    connections,
    incoming,
    follows: followees.map((f) => k(f)),
    eventRegs,
    mentorship,
    mentorAvailability: mentorProfile?.availability ?? "open",
    savedOpps,
    savedFounders: saved.map((s) => s.founderId.toHexString()),
    oppApplied,
    awardApps: noms.map((n) => ({
      id: n._id.toHexString(), categoryId: n.categoryKey, businessId: n.businessId.toHexString(), statement: n.statement,
      status: n.status as MeState["awardApps"][number]["status"], submitted: n.submitted, coi: n.coi,
    })),
    clubApps: apps.map((a) => ({ id: a._id.toHexString(), institution: a.institution, type: a.type, districtId: a.districtId, clubName: a.clubName, organiser: a.organiser, advisor: a.advisor, motivation: a.motivation, status: a.status, created: a.created, minorsInvolved: a.minorsInvolved })),
    clubJoin: Object.fromEntries(joins.map((j) => [j.clubId.toHexString(), j.status === "Active" ? "Member" : "Pending"])),
    members,
    market,
    ideas: ideas.map((i) => ({ id: i._id.toHexString(), title: i.title, problem: i.problem, stage: i.stage, created: i.created })),
    notifications: notes.map(notificationOut),
    recentSearches: u.recentSearches ?? [],
    completedLessons: progress.flatMap((p) => p.completed.map((n) => `${p.resourceSlug}:${n}`)),
    privacy: u.privacy,
    notifPrefs: u.notifPrefs,
    reports,
    courseCompletedAt: Object.fromEntries(progress.filter((p) => p.completedAt).map((p) => [p.resourceSlug, p.completedAt!.toISOString().slice(0, 10)])),
    clubGrowth: u.clubId ? await clubGrowthSeries(u.clubId) : [],
    profileViews: await profileViewSeries(u.founderProfileId ?? null),
    profileEdits: u.founderProfileId
      ? {}
      : { [u._id.toHexString()]: { headline: u.headline, districtId: u.districtId, institution: u.institution ?? "", bio: u.memberProfile?.bio ?? "", education: u.memberProfile?.education ?? "", skills: u.memberProfile?.skills ?? [], interests: u.memberProfile?.interests ?? [], languages: u.memberProfile?.languages ?? ["Bangla", "English"] } },
    people,
  };
}

function lastMonths(n = 6) {
  const months: { key: string; label: string; end: Date }[] = [];
  const d = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - i, 1));
    months.push({ key: x.toISOString().slice(0, 7), label: x.toLocaleString("en", { month: "short", timeZone: "UTC" }), end: new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 1)) });
  }
  return months;
}

async function clubGrowthSeries(clubId: ObjectId) {
  const { clubs, clubMembers } = await cols();
  const [club, members] = await Promise.all([clubs.findOne({ _id: clubId }, { projection: { membersBase: 1 } }), clubMembers.find({ clubId, status: "Active" }, { projection: { createdAt: 1 } }).toArray()]);
  const base = club?.membersBase ?? 0;
  return lastMonths().map((m) => ({ label: m.label, value: base + members.filter((x) => x.createdAt < m.end).length }));
}

async function profileViewSeries(founderId: ObjectId | null) {
  if (!founderId) return [];
  const { profileViews } = await cols();
  const months = lastMonths();
  const rows = await profileViews.find({ founderId, month: { $in: months.map((m) => m.key) } }).toArray();
  return months.map((m) => ({ label: m.label, value: rows.find((r) => r.month === m.key)?.count ?? 0 }));
}

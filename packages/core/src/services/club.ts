import "server-only";
import { ObjectId } from "mongodb";
import { todayISO } from "@ysb/shared";
import { cols } from "../db/collections";
import type { Viewer } from "../auth/session";
import type { Permission } from "../auth/permissions";
import { badRequest, forbidden, notFound } from "../http";
import type * as V from "../validators";
import type { z } from "zod";
import { audit, monthKey, notify } from "./platform";
import { invalidateCatalog } from "./catalog";
import { areaDistricts } from "./me";

type In<S extends z.ZodType> = z.infer<S>;
const now = () => new Date();
const id24 = (v: string) => {
  if (!ObjectId.isValid(v) || v.length !== 24) throw notFound();
  return new ObjectId(v);
};

/** The club the viewer manages. Club roles are scoped to the member's own club. */
async function myClub(v: Viewer, perm: Permission) {
  if (!v.perms.has(perm)) throw forbidden();
  if (!v.user.clubId) throw forbidden("Your account isn't linked to a campus club.");
  const { clubs } = await cols();
  const club = await clubs.findOne({ _id: v.user.clubId });
  if (!club) throw notFound("Club not found.");
  return club;
}

// ── Members
export async function addMember(v: Viewer, input: In<typeof V.clubMemberCreateSchema>) {
  const club = await myClub(v, "club.manage_members");
  const { clubMembers } = await cols();
  const _id = new ObjectId();
  await clubMembers.insertOne({ _id, clubId: club._id, userId: null, name: input.name, dept: input.dept, year: input.year, status: input.status, createdAt: now(), updatedAt: now() });
  invalidateCatalog();
  return { id: _id.toHexString() };
}

export async function setMemberStatus(v: Viewer, id: string, status: "Active" | "Pending" | "Alumni") {
  const club = await myClub(v, "club.manage_members");
  const { clubMembers } = await cols();
  const m = await clubMembers.findOneAndUpdate({ _id: id24(id), clubId: club._id }, { $set: { status, updatedAt: now() } });
  if (!m) throw notFound("Member not found.");
  if (m.userId && m.status === "Pending" && status === "Active") {
    const { users } = await cols();
    await users.updateOne({ _id: m.userId, clubId: { $in: [null, undefined] } }, { $set: { clubId: club._id } });
    await notify(m.userId, { kind: "campus", title: `Welcome to ${club.name}`, body: "Your membership was approved.", href: "/dashboard/club" });
  }
  invalidateCatalog();
}

export async function removeMember(v: Viewer, id: string) {
  const club = await myClub(v, "club.manage_members");
  const { clubMembers } = await cols();
  const m = await clubMembers.findOne({ _id: id24(id), clubId: club._id });
  if (!m) throw notFound("Member not found.");
  if (m.role) throw badRequest("Executive committee members can't be removed here. Propose a committee change instead.");
  await clubMembers.deleteOne({ _id: m._id });
  invalidateCatalog();
}

export async function requestCommitteeChange(v: Viewer, note?: string) {
  const club = await myClub(v, "club.manage_members");
  const { committeeChanges, users } = await cols();
  await committeeChanges.insertOne({ _id: new ObjectId(), clubId: club._id, requestedBy: v.user._id, note: note ?? "", status: "Pending", createdAt: now(), updatedAt: now() });
  const faculty = await users.find({ clubId: club._id, roles: "faculty" }, { projection: { _id: 1 } }).toArray();
  for (const f of faculty) await notify(f._id, { kind: "campus", title: "Committee change proposed", body: `${v.user.name} proposed a change to the ${club.name} executive committee.`, href: "/dashboard/club/committee" });
}

// ── Startup Market
async function currentPeriod(clubId: ObjectId) {
  const { marketStalls } = await cols();
  const latest = await marketStalls.find({ clubId }).sort({ period: -1 }).limit(1).next();
  return latest?.period ?? monthKey();
}

export async function applyMarket(v: Viewer, input: In<typeof V.marketApplySchema>) {
  if (!v.user.clubId) throw forbidden("Join a campus club to apply for a stall.");
  const { marketStalls, clubMembers } = await cols();
  const isMember = (await clubMembers.findOne({ clubId: v.user.clubId, userId: v.user._id, status: "Active" })) || v.user.roles.some((r) => ["club_admin", "faculty", "ambassador", "student"].includes(r));
  if (!isMember) throw forbidden("Only club members can apply for a stall.");
  const _id = new ObjectId();
  await marketStalls.insertOne({ _id, clubId: v.user.clubId, period: await currentPeriod(v.user.clubId), venture: input.venture, owner: v.user.name, ownerUserId: v.user._id, product: input.product, status: "Applied", createdAt: now(), updatedAt: now() });
  return { id: _id.toHexString() };
}

export async function updateStall(v: Viewer, id: string, input: In<typeof V.marketUpdateSchema>) {
  const club = await myClub(v, "club.market.manage");
  const { marketStalls } = await cols();
  const s = await marketStalls.findOne({ _id: id24(id), clubId: club._id });
  if (!s) throw notFound("Stall not found.");
  if (input.sales !== undefined && (input.status ?? s.status) !== "Approved") throw badRequest("Record sales only for approved stalls.");
  await marketStalls.updateOne({ _id: s._id }, { $set: { ...input, updatedAt: now() } });
  if (input.status && s.ownerUserId) await notify(s.ownerUserId, { kind: "campus", title: `Startup Market: ${s.venture} ${input.status.toLowerCase()}`, body: club.name, href: "/dashboard/club/market" });
}

export async function announceWinner(v: Viewer) {
  const club = await myClub(v, "club.market.manage");
  const { marketStalls, clubMembers } = await cols();
  const period = await currentPeriod(club._id);
  const winner = await marketStalls.find({ clubId: club._id, period, status: "Approved", sales: { $gt: 0 } }).sort({ sales: -1 }).limit(1).next();
  if (!winner) throw badRequest("Record sales before announcing a winner.");
  const alreadyConcluded = await marketStalls.findOne({ clubId: club._id, period, isWinner: true }, { projection: { _id: 1 } });
  await marketStalls.updateMany({ clubId: club._id, period }, { $set: { isWinner: false } });
  await marketStalls.updateOne({ _id: winner._id }, { $set: { isWinner: true, updatedAt: now() } });
  const members = await clubMembers.find({ clubId: club._id, status: "Active", userId: { $type: "objectId" } }, { projection: { userId: 1 } }).toArray();
  for (const m of members) await notify(m.userId!, { kind: "campus", title: `Best seller: ${winner.venture}`, body: `${club.name} Startup Market winner for ${period}.`, href: "/dashboard/club/market" });
  await audit(v, "Startup Market winner announced", `${club.name} → ${winner.venture}`, { targetType: "club", targetId: club._id.toHexString() });
  if (!alreadyConcluded) {
    await (await cols()).clubs.updateOne({ _id: club._id }, { $inc: { marketsHeld: 1 } });
    invalidateCatalog();
  }
  return { venture: winner.venture, sales: winner.sales };
}

// ── Activity reports
export async function createReport(v: Viewer, input: In<typeof V.activityReportSchema>) {
  const club = await myClub(v, "club.reports.write");
  const { activityReports, institutions } = await cols();
  const inst = await institutions.findOne({ _id: club.institutionId }, { projection: { districtId: 1 } });
  const _id = new ObjectId();
  await activityReports.insertOne({ _id, clubId: club._id, districtId: inst?.districtId ?? v.user.districtId, createdBy: v.user._id, title: input.title, period: input.period, highlights: input.highlights, status: "Draft", created: todayISO(), createdAt: now(), updatedAt: now() });
  return { id: _id.toHexString() };
}

export async function setReportStatus(v: Viewer, id: string, status: "Submitted" | "Reviewed") {
  const { activityReports, users } = await cols();
  const r = await activityReports.findOne({ _id: id24(id) });
  if (!r) throw notFound("Report not found.");
  if (status === "Submitted") {
    if (!v.perms.has("club.reports.write") || !r.clubId || !v.user.clubId?.equals(r.clubId)) throw forbidden();
    if (r.status !== "Draft") throw badRequest("Only drafts can be submitted.");
    await activityReports.updateOne({ _id: r._id }, { $set: { status, updatedAt: now() } });
    const coords = await users.find({ roles: { $in: ["district_coord", "division_coord"] } }, { projection: { _id: 1, roles: 1, scopes: 1, districtId: 1 } }).toArray();
    for (const c of coords) {
      const role = c.roles.includes("district_coord") ? "district_coord" : "division_coord";
      if (areaDistricts(c as never, role).includes(r.districtId)) await notify(c._id, { kind: "campus", title: "Activity report submitted", body: r.title, href: "/dashboard/region/reports" });
    }
  } else {
    if (!v.perms.has("campus.review_reports")) throw forbidden();
    const national = v.roles.includes("national_admin");
    const role = v.activeRole === "district_coord" || (!v.roles.includes("division_coord") && v.roles.includes("district_coord")) ? "district_coord" : "division_coord";
    if (!national && !areaDistricts(v.user, role).includes(r.districtId)) throw forbidden("This report is outside your area.");
    if (r.status !== "Submitted") throw badRequest("Only submitted reports can be reviewed.");
    await activityReports.updateOne({ _id: r._id }, { $set: { status, reviewedBy: v.user._id, updatedAt: now() } });
    if (r.createdBy) await notify(r.createdBy, { kind: "campus", title: "Activity report reviewed", body: r.title, href: "/dashboard/club/reports" });
    await audit(v, "Activity report reviewed", r.title, { targetType: "activity_report", targetId: r._id.toHexString() });
  }
}

import "server-only";
import { ObjectId } from "mongodb";
import { cols } from "../db/collections";
import type { Viewer } from "../auth/session";
import { verifyPassword } from "../auth/crypto";
import { badRequest, conflict, forbidden } from "../http";
import { enqueue } from "../jobs/queue";
import { audit } from "./platform";
import { invalidateCatalog } from "./catalog";
import { queueMail } from "./email";
import { purgeFiles } from "./files";

/**
 * Self-service account deletion with a 30-day grace period. During the grace period the member can cancel.
 * On the execution date the account is anonymised: personal data is removed, while records other members
 * depend on (mentorship history, event attendance counts, audit entries) keep a "Deleted member" reference.
 */
export const DELETION_GRACE_DAYS = Number(process.env.DELETION_GRACE_DAYS ?? 30);

export async function requestDeletion(v: Viewer, input: { password?: string; reason?: string }) {
  if (v.roles.includes("national_admin")) throw forbidden("Ask another National Admin to remove your admin role before deleting this account.");
  if (v.user.passwordHash && !(await verifyPassword(v.user.passwordHash, input.password ?? ""))) throw badRequest("Your password is incorrect.", { password: "Incorrect password" });
  const { deletionRequests, users } = await cols();
  if (await deletionRequests.findOne({ userId: v.user._id, status: "scheduled" })) throw conflict("Deletion is already scheduled for this account.");
  const now = new Date();
  const executeAt = new Date(now.getTime() + DELETION_GRACE_DAYS * 86400_000);
  const _id = new ObjectId();
  await deletionRequests.insertOne({ _id, userId: v.user._id, requestedAt: now, executeAt, status: "scheduled", reason: input.reason });
  await users.updateOne({ _id: v.user._id }, { $set: { deletionScheduledFor: executeAt, updatedAt: now } });
  await enqueue("account.delete", { requestId: _id.toHexString() }, { runAt: executeAt, dedupeKey: `account.delete:${v.user._id.toHexString()}` });
  await audit(v, "Account deletion requested", v.user.email, { targetType: "user", targetId: v.user._id.toHexString(), meta: { executeAt } });
  await queueMail({
    to: v.user.email,
    subject: "Your YSB account is scheduled for deletion",
    text: `Hi ${v.user.name},\n\nYour YSB account will be deleted on ${executeAt.toISOString().slice(0, 10)}.\nUntil then you can cancel from Settings → Account. If you didn't ask for this, sign in and cancel, then change your password.`,
  });
  return { scheduledFor: executeAt.toISOString() };
}

export async function cancelDeletion(v: Viewer) {
  const { deletionRequests, users, jobs } = await cols();
  const r = await deletionRequests.findOneAndUpdate({ userId: v.user._id, status: "scheduled" }, { $set: { status: "cancelled", completedAt: new Date() } });
  if (!r) throw conflict("No deletion is scheduled for this account.");
  await users.updateOne({ _id: v.user._id }, { $set: { deletionScheduledFor: null, updatedAt: new Date() } });
  await jobs.deleteMany({ kind: "account.delete", status: "queued", dedupeKey: `account.delete:${v.user._id.toHexString()}` });
  await audit(v, "Account deletion cancelled", v.user.email, { targetType: "user", targetId: v.user._id.toHexString() });
  return { cancelled: true };
}

export async function deletionStatus(v: Viewer) {
  const { deletionRequests } = await cols();
  const r = await deletionRequests.findOne({ userId: v.user._id, status: "scheduled" });
  return { scheduledFor: r?.executeAt.toISOString() ?? null };
}

/** Runs from the `account.delete` job. Idempotent: a request that is not due or not scheduled is skipped. */
export async function executeDeletion(requestId: string, now = new Date()) {
  const c = await cols();
  const req = await c.deletionRequests.findOne({ _id: new ObjectId(requestId) });
  if (!req || req.status !== "scheduled") return { skipped: true };
  if (req.executeAt > now) return { skipped: true };
  const userId = req.userId;
  const user = await c.users.findOne({ _id: userId });
  if (!user) return { skipped: true };
  const anon = "Deleted member";

  await c.users.updateOne(
    { _id: userId },
    {
      $set: {
        name: anon,
        email: `deleted+${userId.toHexString()}@deleted.invalid`,
        passwordHash: null,
        status: "Suspended",
        roles: [],
        scopes: [],
        headline: "",
        dateOfBirth: null,
        totp: null,
        recentSearches: [],
        privacy: { profile: "private", contact: false, education: false, businesses: false, connections: "none" },
        deletedAt: now,
        deletionScheduledFor: null,
        updatedAt: now,
      },
      $unset: { memberProfile: "", institution: "", guardianEmail: "" },
    },
  );
  await Promise.all([
    c.sessions.deleteMany({ userId }),
    c.authTokens.deleteMany({ userId }),
    c.pushTokens.deleteMany({ userId }),
    c.notifications.deleteMany({ userId }),
    c.ideas.deleteMany({ userId }),
    c.opportunityTracks.deleteMany({ userId }),
    c.courseProgress.deleteMany({ userId }),
    c.connections.deleteMany({ $or: [{ requesterId: userId }, { addresseeId: userId }] }),
    c.follows.deleteMany({ $or: [{ followerId: userId }, { followeeId: userId }] }),
    c.savedProfiles.deleteMany({ userId }),
    c.clubMembers.updateMany({ userId }, { $set: { userId: null, name: "Former member" } }),
    // Future registrations are cancelled; attended ones stay (they count towards event statistics).
    c.eventRegistrations.updateMany({ userId, attendedAt: null, status: { $ne: "Cancelled" } }, { $set: { status: "Cancelled" } }),
  ]);
  if (user.founderProfileId) {
    const fid = user.founderProfileId;
    await c.founders.updateOne({ _id: fid }, { $set: { name: anon, headline: "", bio: "", skills: [], interests: [], languages: [], updatedAt: now } });
    // Sole-founder businesses are removed from the directory; co-founded ones just lose this founder.
    await c.businesses.updateMany({ founderIds: [fid] as never }, { $set: { deletedAt: now, updatedAt: now } });
    await c.businesses.updateMany({ founderIds: fid }, { $pull: { founderIds: fid }, $set: { updatedAt: now } });
  }
  if (user.mentorProfileId) await c.mentors.updateOne({ _id: user.mentorProfileId }, { $set: { name: anon, bio: "", availability: "paused", updatedAt: now } as never });
  const files = await purgeFiles({ ownerId: userId });
  await c.deletionRequests.updateOne({ _id: req._id }, { $set: { status: "done", completedAt: now } });
  await audit(null, "Account deleted and anonymised", anon, { targetType: "user", targetId: userId.toHexString(), meta: { files } });
  invalidateCatalog();
  return { deleted: true, files };
}

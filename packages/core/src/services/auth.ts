import "server-only";
import { ObjectId } from "mongodb";
import { slugify, todayISO, type Role } from "@ysb/shared";
import { cols } from "../db/collections";
import type { UserDoc } from "../db/types";
import { hashPassword, newToken, sha256, verifyPassword } from "../auth/crypto";
import { ADMIN_GRANTED_ROLES, ADULT_ONLY_ROLES } from "../auth/permissions";
import { createSession, revokeAllSessions, type Viewer } from "../auth/session";
import { ApiError, badRequest, conflict, forbidden, unauthorized } from "../http";
import { audit, getSettings, notify } from "./platform";
import { appUrl, queueMail } from "./email";
import { demoAllowed } from "../env";
import { invalidateCatalog } from "./catalog";

export function ageOn(dob: Date, on = new Date()) {
  let age = on.getUTCFullYear() - dob.getUTCFullYear();
  const m = on.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && on.getUTCDate() < dob.getUTCDate())) age--;
  return age;
}

const MAX_FAILED = 8;
const LOCK_MIN = 15;

export async function register(input: { name: string; email: string; password: string; dateOfBirth: string; guardianEmail?: string }, meta: { ip?: string; userAgent?: string; client: "web" | "mobile" | "admin" }) {
  const settings = await getSettings();
  if (!settings.publicReg) throw forbidden("Public registration is currently closed.");
  const dob = new Date(input.dateOfBirth + "T00:00:00Z");
  if (Number.isNaN(dob.getTime()) || dob > new Date()) throw badRequest("Enter a valid date of birth", { dateOfBirth: "Enter a valid date of birth" });
  const age = ageOn(dob);
  if (age < 13) throw badRequest("Members must be 13 or older", { dateOfBirth: "Members must be 13 or older" });
  const isMinor = age < 18;
  if (isMinor && !settings.schools) throw forbidden("Registration for members under 18 is currently closed.");
  if (isMinor && !/^\S+@\S+\.\S+$/.test(input.guardianEmail ?? "")) throw badRequest("A parent or guardian email is required for members under 18", { guardianEmail: "A parent or guardian email is required for members under 18" });
  if (isMinor && input.guardianEmail === input.email) throw badRequest("The guardian email must be different from yours", { guardianEmail: "Use your parent or guardian's own email" });

  const { users } = await cols();
  if (await users.findOne({ email: input.email }, { projection: { _id: 1 } })) throw conflict("An account with this email already exists. Try logging in or resetting your password.");
  const now = new Date();
  const user: UserDoc = {
    _id: new ObjectId(),
    email: input.email,
    passwordHash: await hashPassword(input.password),
    name: input.name,
    dateOfBirth: dob,
    isMinor,
    guardianEmail: isMinor ? input.guardianEmail : undefined,
    guardianConsentAt: null,
    emailVerifiedAt: null,
    status: "Active",
    roles: [],
    scopes: [],
    onboarded: false,
    headline: "",
    districtId: "dhaka",
    locale: "en",
    // Members under 18 are private by default (docs/SECURITY.md).
    privacy: isMinor ? { profile: "private", contact: false, education: false, businesses: true, connections: "none" } : { profile: "public", contact: false, education: true, businesses: true, connections: "verified" },
    notifPrefs: { connection: true, event: true, mentorship: true, award: true, opportunity: true, announcement: true, email: false },
    recentSearches: [],
    createdAt: now,
    updatedAt: now,
  };
  await users.insertOne(user);
  await sendVerification(user);
  if (isMinor) await sendGuardianConsent(user);
  const { token } = await createSession(user, meta.client, meta);
  return { user, token };
}

async function issueToken(userId: ObjectId, kind: "password_reset" | "email_verify" | "guardian_consent", hours: number) {
  const { authTokens } = await cols();
  await authTokens.deleteMany({ userId, kind, usedAt: null });
  const token = newToken();
  await authTokens.insertOne({ _id: new ObjectId(), tokenHash: sha256(token), kind, userId, createdAt: new Date(), expiresAt: new Date(Date.now() + hours * 3600_000), usedAt: null });
  return token;
}

async function consumeToken(token: string, kind: "password_reset" | "email_verify" | "guardian_consent") {
  const { authTokens } = await cols();
  const doc = await authTokens.findOneAndUpdate({ tokenHash: sha256(token), kind, usedAt: null, expiresAt: { $gt: new Date() } }, { $set: { usedAt: new Date() } });
  if (!doc) throw new ApiError(400, "invalid_token", "This link is invalid or has expired. Please request a new one.");
  return doc.userId;
}

export async function sendVerification(user: UserDoc) {
  const token = await issueToken(user._id, "email_verify", 48);
  await queueMail({ to: user.email, subject: "Confirm your YSB email", text: `Hi ${user.name},\n\nConfirm your email address to publish your profile:\n${appUrl(`/verify-email?token=${token}`)}\n\nThis link expires in 48 hours.` });
}

async function sendGuardianConsent(user: UserDoc) {
  if (!user.guardianEmail) return;
  const token = await issueToken(user._id, "guardian_consent", 24 * 14);
  await queueMail({
    to: user.guardianEmail,
    subject: `${user.name} has joined Youth Startup Bangladesh`,
    text: `Hello,\n\n${user.name} registered on Youth Startup Bangladesh and listed you as their parent or guardian.\nMembers under 18 have private profiles, cannot be messaged by adults, and need your consent for in-person events.\n\nTo give consent, open:\n${appUrl(`/guardian-consent?token=${token}`)}\n\nIf you don't recognise this, you can ignore this email.`,
  });
}

export async function verifyEmail(token: string) {
  const userId = await consumeToken(token, "email_verify");
  const { users } = await cols();
  await users.updateOne({ _id: userId }, { $set: { emailVerifiedAt: new Date(), updatedAt: new Date() } });
}

export async function guardianConsent(token: string) {
  const userId = await consumeToken(token, "guardian_consent");
  const { users } = await cols();
  await users.updateOne({ _id: userId }, { $set: { guardianConsentAt: new Date(), updatedAt: new Date() } });
  await notify(userId, { kind: "announcement", title: "Guardian consent received", body: "You can now register for in-person events.", href: "/dashboard/events" });
}

export async function login(email: string, password: string, meta: { ip?: string; userAgent?: string; client: "web" | "mobile" | "admin" }) {
  const { users } = await cols();
  const user = await users.findOne({ email });
  if (user?.lockedUntil && user.lockedUntil > new Date()) throw new ApiError(429, "locked", "Too many failed attempts. Please try again in a few minutes or reset your password.");
  const ok = await verifyPassword(user?.passwordHash, password);
  if (!user || !ok) {
    if (user) {
      const failed = (user.failedLogins ?? 0) + 1;
      await users.updateOne({ _id: user._id }, { $set: { failedLogins: failed, lockedUntil: failed >= MAX_FAILED ? new Date(Date.now() + LOCK_MIN * 60_000) : null } });
    }
    throw unauthorized("Email or password is incorrect.");
  }
  if (user.status !== "Active" || user.deletedAt) throw forbidden("This account is suspended. Contact YSB support if you think this is a mistake.");
  await users.updateOne({ _id: user._id }, { $set: { failedLogins: 0, lockedUntil: null } });
  const { token } = await createSession(user, meta.client, meta);
  return { user, token };
}

/**
 * Passwordless sign-in to seeded demo accounts. Only when DEMO_LOGIN_ENABLED=true, never when APP_ENV is
 * production, and only for `isDemo` users.
 */
export async function demoLogin(email: string, meta: { ip?: string; userAgent?: string; client: "web" | "mobile" | "admin" }) {
  if (!demoAllowed()) throw forbidden("Demo accounts are not enabled on this server.");
  const { users } = await cols();
  const user = await users.findOne({ email, isDemo: true, passwordHash: { $ne: null } });
  if (!user || user.status !== "Active") throw unauthorized("Demo account not found. Run `npm run db:seed` first.");
  const { token } = await createSession(user, meta.client, meta);
  return { user, token };
}

export async function forgotPassword(email: string) {
  const { users } = await cols();
  const user = await users.findOne({ email, status: "Active" });
  // Same response whether or not the account exists (no account enumeration).
  if (!user || !user.passwordHash) return;
  const token = await issueToken(user._id, "password_reset", 1);
  await queueMail({ to: user.email, subject: "Reset your YSB password", text: `Hi ${user.name},\n\nUse this link to set a new password (valid for 1 hour, single use):\n${appUrl(`/reset-password?token=${token}`)}\n\nIf you didn't ask for this, ignore this email.` });
}

export async function resetPassword(token: string, password: string) {
  const userId = await consumeToken(token, "password_reset");
  const { users } = await cols();
  await users.updateOne({ _id: userId }, { $set: { passwordHash: await hashPassword(password), failedLogins: 0, lockedUntil: null, updatedAt: new Date() } });
  await revokeAllSessions(userId);
}

export async function changePassword(v: Viewer, current: string, next: string) {
  if (!(await verifyPassword(v.user.passwordHash, current))) throw badRequest("Your current password is incorrect.", { currentPassword: "Incorrect password" });
  const { users } = await cols();
  await users.updateOne({ _id: v.user._id }, { $set: { passwordHash: await hashPassword(next), updatedAt: new Date() } });
  await revokeAllSessions(v.user._id, v.session._id);
}

export async function uniqueSlug(name: string, coll: "founders" | "mentors" | "businesses") {
  const c = await cols();
  const base = slugify(name) || "member";
  for (let i = 0; i < 50; i++) {
    const slug = i === 0 ? base : `${base}-${i + 1}`;
    if (!(await c[coll].findOne({ slug }, { projection: { _id: 1 } }))) return slug;
  }
  return `${base}-${new ObjectId().toHexString().slice(-6)}`;
}

export async function completeOnboarding(v: Viewer, input: { roles: Role[]; districtId?: string; institution?: string; headline?: string; interests?: string[] }) {
  const c = await cols();
  const u = v.user;
  const requested = [...new Set(input.roles)];
  if (u.isMinor && requested.some((r) => ADULT_ONLY_ROLES.includes(r))) throw forbidden("Mentor and investor roles are available from age 18.");
  // Club executive and coordinator roles are granted by an administrator; members start as students.
  const pendingAdmin = requested.filter((r) => ADMIN_GRANTED_ROLES.includes(r));
  let roles = requested.filter((r) => !ADMIN_GRANTED_ROLES.includes(r));
  if (!roles.length) roles = ["student"];
  roles = [...new Set([...u.roles, ...roles])];

  const now = new Date();
  const districtId = input.districtId ?? u.districtId;
  const set: Partial<UserDoc> = { roles, onboarded: true, districtId, updatedAt: now };
  if (input.institution) set.institution = input.institution;
  if (input.headline) set.headline = input.headline;

  if ((roles.includes("founder") || roles.includes("cofounder")) && !u.founderProfileId) {
    const _id = new ObjectId();
    await c.founders.insertOne({
      _id, userId: u._id, slug: await uniqueSlug(u.name, "founders"), name: u.name, headline: input.headline ?? "", bio: "", districtId,
      institution: input.institution ?? "", education: "", founderType: roles.includes("student") ? "Student founder" : roles.includes("cofounder") ? "Co-founder" : "Solo founder",
      skills: [], interests: input.interests ?? [], languages: ["Bangla", "English"], achievements: [], verification: "not_submitted", joined: todayISO(),
      createdAt: now, updatedAt: now,
    });
    set.founderProfileId = _id;
  }
  if (roles.includes("mentor") && !u.mentorProfileId) {
    const _id = new ObjectId();
    await c.mentors.insertOne({
      _id, userId: u._id, slug: await uniqueSlug(u.name, "mentors"), name: u.name, title: input.headline ?? "Mentor", org: "", expertise: input.interests ?? [], industries: [],
      years: 0, bio: "", topics: [], availability: "paused", preferredStages: [], districtId, sessionsBase: 0, verification: "pending", createdAt: now, updatedAt: now,
    });
    set.mentorProfileId = _id;
  }
  await c.users.updateOne({ _id: u._id }, { $set: set });
  if (pendingAdmin.length) {
    await notify(u._id, { kind: "campus", title: "Club executive access requested", body: "Club executive tools are unlocked once your club is approved or a YSB admin grants the role.", href: "/campus/apply" });
    await audit(v, "Role requested at onboarding", `${u.name} → ${pendingAdmin.join(", ")}`, { targetType: "user", targetId: u._id.toHexString() });
  }
  invalidateCatalog();
  return { roles, pendingAdmin };
}

import "server-only";
import { ObjectId } from "mongodb";
import QRCode from "qrcode";
import { cols } from "../db/collections";
import type { Viewer } from "../auth/session";
import { verifyPassword } from "../auth/crypto";
import { ADMIN_PERMISSIONS } from "../auth/permissions";
import { badRequest, conflict, forbidden, notFound } from "../http";
import { decryptSecret, encryptSecret, generateRecoveryCodes, generateSecret, hashRecoveryCode, otpauthUri, verifyTotp } from "../auth/totp";
import { audit, getSettings } from "./platform";

/**
 * Two-factor authentication for administrators. Members can turn it on too; for anyone holding an admin
 * permission it is required (while the `twoFA` platform setting is on) and is checked again every
 * ADMIN_MFA_HOURS (default 12) on the session, as a step-up before admin actions.
 */
export const ADMIN_MFA_HOURS = Number(process.env.ADMIN_MFA_HOURS ?? 12);

export const holdsAdminPermission = (v: Viewer) => ADMIN_PERMISSIONS.some((p) => v.perms.has(p));
export const mfaFresh = (v: Viewer, now = Date.now()) => !!v.session.mfaAt && now - v.session.mfaAt.getTime() < ADMIN_MFA_HOURS * 3600_000;

export async function mfaRequired(v: Viewer) {
  return holdsAdminPermission(v) && (await getSettings()).twoFA;
}

export async function status(v: Viewer) {
  const enabled = !!v.user.totp?.enabledAt;
  return {
    enabled,
    required: await mfaRequired(v),
    verified: enabled && mfaFresh(v),
    recoveryCodesLeft: enabled ? (v.user.totp?.recoveryHashes.length ?? 0) : 0,
  };
}

export async function beginSetup(v: Viewer, password?: string) {
  if (v.user.totp?.enabledAt) throw conflict("Two-factor authentication is already on.");
  // Re-enter the password, so a stolen session alone can't enrol the thief's phone.
  if (v.user.passwordHash && !(await verifyPassword(v.user.passwordHash, password ?? ""))) throw badRequest("Your password is incorrect.", { password: "Incorrect password" });
  const secret = generateSecret();
  const { users } = await cols();
  await users.updateOne({ _id: v.user._id }, { $set: { totp: { secretEnc: encryptSecret(secret), enabledAt: null, recoveryHashes: [] }, updatedAt: new Date() } });
  const uri = otpauthUri(secret, v.user.email);
  const qr = await QRCode.toDataURL(uri, { margin: 1, width: 220, errorCorrectionLevel: "M" });
  return { secret: secret.replace(/(.{4})/g, "$1 ").trim(), otpauthUri: uri, qr };
}

async function markSession(v: Viewer) {
  const { sessions } = await cols();
  const now = new Date();
  await sessions.updateOne({ _id: v.session._id }, { $set: { mfaAt: now } });
  v.session.mfaAt = now;
}

export async function confirmSetup(v: Viewer, code: string) {
  const t = v.user.totp;
  if (!t || t.enabledAt) throw conflict("Start two-factor setup first.");
  const step = verifyTotp(decryptSecret(t.secretEnc), code);
  if (step === null) throw badRequest("That code didn't match. Check your authenticator app's time and try again.", { code: "Incorrect code" });
  const codes = generateRecoveryCodes();
  const { users } = await cols();
  await users.updateOne({ _id: v.user._id }, { $set: { "totp.enabledAt": new Date(), "totp.recoveryHashes": codes.map(hashRecoveryCode), "totp.lastStep": step, updatedAt: new Date() } });
  await markSession(v);
  await audit(v, "Two-factor authentication turned on", v.user.email, { targetType: "user", targetId: v.user._id.toHexString() });
  return { recoveryCodes: codes };
}

/** Accept a TOTP code (not reused) or a recovery code (consumed). Returns how the check passed. */
async function check(v: Viewer, code: string): Promise<"totp" | "recovery"> {
  const t = v.user.totp;
  if (!t?.enabledAt) throw conflict("Two-factor authentication is not on for this account.");
  const { users } = await cols();
  if (/^\d{6}$/.test(code)) {
    const step = verifyTotp(decryptSecret(t.secretEnc), code, { afterStep: t.lastStep });
    if (step === null) throw badRequest("That code didn't match or was already used.", { code: "Incorrect code" });
    // Conditional write: two concurrent requests can't both use the same step.
    const r = await users.updateOne({ _id: v.user._id, $or: [{ "totp.lastStep": { $lt: step } }, { "totp.lastStep": { $exists: false } }] }, { $set: { "totp.lastStep": step } });
    if (!r.modifiedCount) throw badRequest("That code was already used. Wait for the next one.", { code: "Code already used" });
    return "totp";
  }
  const h = hashRecoveryCode(code);
  const r = await users.updateOne({ _id: v.user._id, "totp.recoveryHashes": h }, { $pull: { "totp.recoveryHashes": h } });
  if (!r.modifiedCount) throw badRequest("That recovery code isn't valid or was already used.", { code: "Invalid recovery code" });
  return "recovery";
}

export async function verify(v: Viewer, code: string) {
  const how = await check(v, code);
  await markSession(v);
  if (how === "recovery") await audit(v, "Signed in with a two-factor recovery code", v.user.email, { targetType: "user", targetId: v.user._id.toHexString() });
  return status(v);
}

export async function regenerateRecoveryCodes(v: Viewer, code: string) {
  await check(v, code);
  const codes = generateRecoveryCodes();
  const { users } = await cols();
  await users.updateOne({ _id: v.user._id }, { $set: { "totp.recoveryHashes": codes.map(hashRecoveryCode) } });
  await audit(v, "Two-factor recovery codes regenerated", v.user.email, { targetType: "user", targetId: v.user._id.toHexString() });
  return { recoveryCodes: codes };
}

export async function disable(v: Viewer, code: string, password: string) {
  if (await mfaRequired(v)) throw forbidden("Two-factor authentication is required for admin accounts and can't be turned off.");
  if (!(await verifyPassword(v.user.passwordHash, password))) throw badRequest("Your password is incorrect.", { password: "Incorrect password" });
  await check(v, code);
  const { users } = await cols();
  await users.updateOne({ _id: v.user._id }, { $set: { totp: null, updatedAt: new Date() } });
  await audit(v, "Two-factor authentication turned off", v.user.email, { targetType: "user", targetId: v.user._id.toHexString() });
  return { enabled: false };
}

/** National Admin resets another member's 2FA (lost phone). Signs them out everywhere. */
export async function adminReset(v: Viewer, userId: ObjectId) {
  if (userId.equals(v.user._id)) throw forbidden("Ask another National Admin to reset your own two-factor authentication.");
  const { users, sessions } = await cols();
  const u = await users.findOne({ _id: userId });
  if (!u) throw notFound("Member not found.");
  await users.updateOne({ _id: userId }, { $set: { totp: null, updatedAt: new Date() } });
  await sessions.deleteMany({ userId });
  await audit(v, "Two-factor authentication reset", u.email, { targetType: "user", targetId: userId.toHexString() });
  return { reset: true };
}

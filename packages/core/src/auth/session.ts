import "server-only";
import { ObjectId } from "mongodb";
import type { Role } from "@ysb/shared";
import { cols } from "../db/collections";
import type { SessionDoc, UserDoc } from "../db/types";
import { newToken, sha256 } from "./crypto";
import { isStaff, permissionsFor, type Permission } from "./permissions";

export const SESSION_DAYS = Number(process.env.SESSION_DAYS ?? 30);
const secure = process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1";
/**
 * The Admin Panel (apps/admin, YSB_APP=admin) is a separate app on its own subdomain with its own sessions:
 * a different cookie, sessions marked client "admin", and only staff accounts. A website session never opens
 * the Admin Panel and an Admin Panel session never works on the website. `__Host-` cookies are host-only, so
 * the two subdomains can't read each other's cookie either.
 */
export const isAdminApp = () => process.env.YSB_APP === "admin";
export const SESSION_COOKIE = isAdminApp() ? (secure ? "__Host-ysb_admin" : "ysb_admin") : secure ? "__Host-ysb_session" : "ysb_session";
/** Admin Panel sessions are shorter: 12 hours from sign-in (ADMIN_SESSION_HOURS), then sign in again. */
export const sessionDays = () => (isAdminApp() ? Number(process.env.ADMIN_SESSION_HOURS ?? 12) / 24 : SESSION_DAYS);

export type Viewer = {
  user: UserDoc;
  session: SessionDoc;
  roles: Role[];
  activeRole: Role | null;
  perms: Set<Permission>;
  via: "cookie" | "bearer";
};

export function cookieHeader(token: string, maxAgeSec = Math.round(sessionDays() * 86400)) {
  return [`${SESSION_COOKIE}=${token}`, "Path=/", "HttpOnly", "SameSite=Lax", `Max-Age=${maxAgeSec}`, secure ? "Secure" : ""].filter(Boolean).join("; ");
}
export const clearCookieHeader = () => cookieHeader("", 0);

export async function createSession(user: UserDoc, client: "web" | "mobile" | "admin", meta: { ip?: string; userAgent?: string } = {}) {
  const { sessions } = await cols();
  const token = newToken();
  const now = new Date();
  const doc: SessionDoc = {
    _id: new ObjectId(),
    tokenHash: sha256(token),
    userId: user._id,
    client,
    activeRole: user.roles[0] ?? null,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: new Date(now.getTime() + (client === "admin" ? sessionDays() : SESSION_DAYS) * 86400_000),
    ip: meta.ip,
    userAgent: meta.userAgent?.slice(0, 300),
  };
  await sessions.insertOne(doc);
  return { token, session: doc };
}

export async function revokeSession(token: string) {
  const { sessions } = await cols();
  await sessions.deleteOne({ tokenHash: sha256(token) });
}

export async function revokeAllSessions(userId: ObjectId, exceptSessionId?: ObjectId) {
  const { sessions } = await cols();
  await sessions.deleteMany({ userId, ...(exceptSessionId ? { _id: { $ne: exceptSessionId } } : {}) });
}

/** Resolve a viewer from a raw session token. Returns null for unknown/expired sessions or suspended users. */
export async function viewerFromToken(token: string | undefined | null, via: Viewer["via"]): Promise<Viewer | null> {
  if (!token || token.length < 20 || token.length > 200) return null;
  const { sessions, users } = await cols();
  const session = await sessions.findOne({ tokenHash: sha256(token) });
  if (!session || session.expiresAt < new Date()) return null;
  // Each app only accepts its own sessions.
  if (isAdminApp() ? session.client !== "admin" : session.client === "admin") return null;
  const user = await users.findOne({ _id: session.userId });
  if (!user || user.status !== "Active" || user.deletedAt) return null;
  // Losing every staff role ends Admin Panel access at the next request.
  if (session.client === "admin" && !isStaff(user.roles)) return null;
  // Sliding expiry for website sessions, written at most once per hour. Admin sessions keep their fixed end.
  if (session.client !== "admin" && Date.now() - session.lastSeenAt.getTime() > 3600_000) {
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
    await sessions.updateOne({ _id: session._id }, { $set: { lastSeenAt: new Date(), expiresAt } });
  }
  const roles = user.roles;
  const activeRole = session.activeRole && roles.includes(session.activeRole) ? session.activeRole : (roles[0] ?? null);
  return { user, session, roles, activeRole, perms: permissionsFor(roles), via };
}

export function tokenFromRequest(req: Request): { token: string | null; via: Viewer["via"] } {
  const auth = req.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) return { token: auth.slice(7).trim(), via: "bearer" };
  const cookie = req.headers.get("cookie") ?? "";
  const m = cookie.split(/;\s*/).find((c) => c.startsWith(SESSION_COOKIE + "="));
  return { token: m ? decodeURIComponent(m.slice(SESSION_COOKIE.length + 1)) : null, via: "cookie" };
}

export async function viewerFromRequest(req: Request) {
  const { token, via } = tokenFromRequest(req);
  return viewerFromToken(token, via);
}

/** For Server Components / layouts. */
export async function viewerFromCookies(): Promise<Viewer | null> {
  const { cookies } = await import("next/headers");
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return viewerFromToken(token, "cookie");
}

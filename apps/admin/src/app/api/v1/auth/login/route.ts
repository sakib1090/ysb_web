import { route, clientIp, forbidden } from "@ysb/core/http";
import { loginSchema } from "@ysb/core/validators";
import { hit, LIMITS } from "@ysb/core/auth/rate-limit";
import { login } from "@ysb/core/services/auth";
import { revokeSession } from "@ysb/core/auth/session";
import { isStaff } from "@ysb/core/auth/permissions";
import { sessionResponse } from "@ysb/core/auth/respond";
import { audit } from "@ysb/core/services/platform";

/**
 * Admin Panel sign-in. Creates an "admin" session (separate from website sessions, 12 hours) and only for
 * accounts holding a staff role. Two-factor is checked next, by the panel, before any admin data loads.
 */
export const POST = route({ body: loginSchema, rateLimit: { name: "admin-login", ...LIMITS.login } }, async ({ req, body }) => {
  const perEmail = await hit(`admin-login-email:${body.email}`, LIMITS.loginEmail.limit, LIMITS.loginEmail.windowSec);
  if (!perEmail.ok) return Response.json({ ok: false, error: { code: "rate_limited", message: "Too many attempts. Please wait and try again." } }, { status: 429, headers: { "Retry-After": String(perEmail.retryAfter) } });
  const { user, token } = await login(body.email, body.password, { ip: clientIp(req), userAgent: req.headers.get("user-agent") ?? undefined, client: "admin" });
  if (!isStaff(user.roles)) {
    await revokeSession(token);
    throw forbidden("This account doesn't have Admin Panel access. Members sign in on the website.");
  }
  await audit({ user } as Parameters<typeof audit>[0], "Admin Panel sign-in", user.email, { targetType: "user", targetId: user._id.toHexString(), ip: clientIp(req) }).catch(() => undefined);
  return sessionResponse(req, user, token);
});

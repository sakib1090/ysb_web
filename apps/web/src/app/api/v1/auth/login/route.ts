import { route, clientIp } from "@ysb/core/http";
import { loginSchema } from "@ysb/core/validators";
import { hit, LIMITS } from "@ysb/core/auth/rate-limit";
import { login } from "@ysb/core/services/auth";
import { clientKind, sessionResponse } from "@ysb/core/auth/respond";

export const POST = route({ body: loginSchema, rateLimit: { name: "login", ...LIMITS.login } }, async ({ req, body }) => {
  // Second limiter keyed by email slows credential stuffing against one account from many IPs.
  const perEmail = await hit(`login-email:${body.email}`, LIMITS.loginEmail.limit, LIMITS.loginEmail.windowSec);
  if (!perEmail.ok) return Response.json({ ok: false, error: { code: "rate_limited", message: "Too many attempts. Please wait and try again." } }, { status: 429, headers: { "Retry-After": String(perEmail.retryAfter) } });
  const { user, token } = await login(body.email, body.password, { ip: clientIp(req), userAgent: req.headers.get("user-agent") ?? undefined, client: clientKind(req) });
  return sessionResponse(req, user, token);
});

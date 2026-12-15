import { route, clientIp } from "@ysb/core/http";
import { demoLoginSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { demoLogin } from "@ysb/core/services/auth";
import { clientKind, sessionResponse } from "@ysb/core/auth/respond";

/** Only active when DEMO_LOGIN_ENABLED=true (development/staging with seed data). */
export const POST = route({ body: demoLoginSchema, rateLimit: { name: "login", ...LIMITS.login } }, async ({ req, body }) => {
  const { user, token } = await demoLogin(body.email, { ip: clientIp(req), userAgent: req.headers.get("user-agent") ?? undefined, client: clientKind(req) });
  return sessionResponse(req, user, token);
});

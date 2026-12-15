import { route, clientIp } from "@ysb/core/http";
import { registerSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { register } from "@ysb/core/services/auth";
import { clientKind, sessionResponse } from "@ysb/core/auth/respond";

export const POST = route({ body: registerSchema, rateLimit: { name: "register", ...LIMITS.register } }, async ({ req, body }) => {
  const { user, token } = await register(
    { name: body.name, email: body.email, password: body.password, dateOfBirth: body.dateOfBirth, guardianEmail: body.guardianEmail || undefined },
    { ip: clientIp(req), userAgent: req.headers.get("user-agent") ?? undefined, client: clientKind(req) },
  );
  return sessionResponse(req, user, token);
});

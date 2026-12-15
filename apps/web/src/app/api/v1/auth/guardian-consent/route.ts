import { route } from "@ysb/core/http";
import { tokenSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { guardianConsent } from "@ysb/core/services/auth";

export const POST = route({ body: tokenSchema, rateLimit: { name: "guardian", ...LIMITS.passwordReset } }, async ({ body }) => {
  await guardianConsent(body.token);
  return { consented: true };
});

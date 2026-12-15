import { route } from "@ysb/core/http";
import { resetSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { resetPassword } from "@ysb/core/services/auth";

export const POST = route({ body: resetSchema, rateLimit: { name: "pwreset", ...LIMITS.passwordReset } }, async ({ body }) => {
  await resetPassword(body.token, body.password);
  return { reset: true };
});

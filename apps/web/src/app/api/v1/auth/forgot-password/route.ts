import { route } from "@ysb/core/http";
import { forgotSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { forgotPassword } from "@ysb/core/services/auth";

export const POST = route({ body: forgotSchema, rateLimit: { name: "pwreset", ...LIMITS.passwordReset } }, async ({ body }) => {
  await forgotPassword(body.email);
  return { sent: true };
});

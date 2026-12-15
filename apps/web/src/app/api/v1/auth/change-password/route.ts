import { route } from "@ysb/core/http";
import { changePasswordSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { changePassword } from "@ysb/core/services/auth";

export const POST = route({ auth: true, body: changePasswordSchema, rateLimit: { name: "pwchange", ...LIMITS.passwordReset, by: "user" } }, async ({ viewer, body }) => {
  await changePassword(viewer, body.currentPassword, body.newPassword);
  return { changed: true };
});

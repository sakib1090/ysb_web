import { route } from "@ysb/core/http";
import { tokenSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { sendVerification, verifyEmail } from "@ysb/core/services/auth";

export const POST = route({ body: tokenSchema, rateLimit: { name: "verify", ...LIMITS.passwordReset } }, async ({ body }) => {
  await verifyEmail(body.token);
  return { verified: true };
});

/** Resend the verification email to the signed-in user. */
export const PUT = route({ auth: true, rateLimit: { name: "verify-resend", limit: 3, windowSec: 3600, by: "user" } }, async ({ viewer }) => {
  if (!viewer.user.emailVerifiedAt) await sendVerification(viewer.user);
  return { sent: !viewer.user.emailVerifiedAt };
});

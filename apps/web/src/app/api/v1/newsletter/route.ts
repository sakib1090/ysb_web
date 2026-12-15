import { route } from "@ysb/core/http";
import { newsletterSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { subscribeNewsletter } from "@ysb/core/services/member";

export const POST = route({ body: newsletterSchema, rateLimit: { name: "newsletter", ...LIMITS.report } }, async ({ body }) => {
  await subscribeNewsletter(body.email);
  return { subscribed: true };
});

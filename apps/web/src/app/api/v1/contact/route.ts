import { route } from "@ysb/core/http";
import { contactSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { contactMessage } from "@ysb/core/services/member";

export const POST = route({ body: contactSchema, rateLimit: { name: "contact", ...LIMITS.report } }, async ({ viewer, body }) => {
  await contactMessage(viewer, body);
  return { received: true };
});

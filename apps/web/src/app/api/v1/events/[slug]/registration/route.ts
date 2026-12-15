import { route } from "@ysb/core/http";
import { eventRegisterSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { cancelEvent, registerEvent } from "@ysb/core/services/member";

export const POST = route({ auth: true, body: eventRegisterSchema, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, params, body }) => registerEvent(viewer, params.slug, body));
export const DELETE = route({ auth: true, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, params }) => {
  await cancelEvent(viewer, params.slug);
  return { cancelled: true };
});

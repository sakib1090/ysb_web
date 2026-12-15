import { route } from "@ysb/core/http";
import { mentorshipUpdateSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { updateMentorship } from "@ysb/core/services/member";

export const PATCH = route({ auth: true, body: mentorshipUpdateSchema, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, params, body }) => {
  await updateMentorship(viewer, params.id, body);
  return { saved: true };
});

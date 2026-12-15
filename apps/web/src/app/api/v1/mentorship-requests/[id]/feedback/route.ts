import { route } from "@ysb/core/http";
import { mentorshipFeedbackSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { mentorshipFeedback } from "@ysb/core/services/member";

export const POST = route({ auth: true, body: mentorshipFeedbackSchema, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, params, body }) => {
  await mentorshipFeedback(viewer, params.id, body);
  return { saved: true };
});

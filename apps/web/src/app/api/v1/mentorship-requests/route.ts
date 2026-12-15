import { route } from "@ysb/core/http";
import { mentorshipRequestSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { requestMentorship } from "@ysb/core/services/member";

export const POST = route({ auth: true, permission: "mentorship.request", body: mentorshipRequestSchema, rateLimit: { name: "connect", ...LIMITS.connect, by: "user" } }, async ({ viewer, body }) => {
  await requestMentorship(viewer, body);
  return { sent: true };
});

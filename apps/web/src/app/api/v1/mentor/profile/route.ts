import { route } from "@ysb/core/http";
import { mentorProfileSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { updateMentorProfile } from "@ysb/core/services/member";

export const PATCH = route({ auth: true, permission: "mentorship.respond", body: mentorProfileSchema, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, body }) => {
  await updateMentorProfile(viewer, body);
  return { saved: true };
});

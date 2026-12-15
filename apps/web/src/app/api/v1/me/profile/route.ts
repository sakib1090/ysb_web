import { route } from "@ysb/core/http";
import { profileSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { updateProfile } from "@ysb/core/services/member";

export const PATCH = route({ auth: true, permission: "profile.manage_own", body: profileSchema, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, body }) => {
  await updateProfile(viewer, body);
  return { saved: true };
});

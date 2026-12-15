import { route } from "@ysb/core/http";
import { preferencesSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { updatePreferences } from "@ysb/core/services/member";

export const PATCH = route({ auth: true, body: preferencesSchema, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, body }) => {
  await updatePreferences(viewer, body);
  return { saved: true };
});

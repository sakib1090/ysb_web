import { route } from "@ysb/core/http";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { removeIdea } from "@ysb/core/services/member";

export const DELETE = route({ auth: true, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, params }) => {
  await removeIdea(viewer, params.id);
  return { removed: true };
});

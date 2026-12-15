import { route } from "@ysb/core/http";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { joinClub } from "@ysb/core/services/member";

export const POST = route({ auth: true, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, params }) => {
  await joinClub(viewer, params.id);
  return { requested: true };
});

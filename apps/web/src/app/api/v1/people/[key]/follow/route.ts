import { route } from "@ysb/core/http";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { setFollow } from "@ysb/core/services/member";

export const PUT = route({ auth: true, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, params }) => {
  await setFollow(viewer, params.key, true);
  return { following: true };
});
export const DELETE = route({ auth: true, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, params }) => {
  await setFollow(viewer, params.key, false);
  return { following: false };
});

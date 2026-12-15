import { route } from "@ysb/core/http";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { setOpportunitySaved } from "@ysb/core/services/member";

export const PUT = route({ auth: true, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, params }) => {
  await setOpportunitySaved(viewer, params.slug, true);
  return { saved: true };
});
export const DELETE = route({ auth: true, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, params }) => {
  await setOpportunitySaved(viewer, params.slug, false);
  return { saved: false };
});

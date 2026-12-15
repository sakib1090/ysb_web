import { route } from "@ysb/core/http";
import { oppApplySchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { setOpportunityApplied } from "@ysb/core/services/member";

export const PUT = route({ auth: true, body: oppApplySchema, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, params, body }) => {
  await setOpportunityApplied(viewer, params.slug, body.status);
  return { saved: true };
});

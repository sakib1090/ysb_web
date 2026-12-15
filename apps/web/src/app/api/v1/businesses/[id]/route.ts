import { route } from "@ysb/core/http";
import { businessUpdateSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { updateBusiness } from "@ysb/core/services/member";
import { getRecord } from "@ysb/core/services/directory";

export const GET = route({}, async ({ params, viewer }) => getRecord("businesses", params.id, !!viewer));
export const PATCH = route({ auth: true, body: businessUpdateSchema, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, params, body }) => {
  await updateBusiness(viewer, params.id, body);
  return { saved: true };
});

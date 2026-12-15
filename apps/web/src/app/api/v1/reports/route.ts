import { route } from "@ysb/core/http";
import { reportSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { report } from "@ysb/core/services/member";

export const POST = route({ body: reportSchema, rateLimit: { name: "report", ...LIMITS.report } }, async ({ viewer, body }) => {
  await report(viewer, body);
  return { received: true };
});

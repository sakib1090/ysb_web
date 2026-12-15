import { route } from "@ysb/core/http";
import { introSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { requestIntro } from "@ysb/core/services/member";

export const POST = route({ auth: true, permission: "investor.discover", body: introSchema, rateLimit: { name: "connect", ...LIMITS.connect, by: "user" } }, async ({ viewer, body }) => {
  await requestIntro(viewer, body);
  return { sent: true };
});

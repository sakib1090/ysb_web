import { route } from "@ysb/core/http";
import { collaborationSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { collaborate } from "@ysb/core/services/member";

export const POST = route({ auth: true, body: collaborationSchema, rateLimit: { name: "connect", ...LIMITS.connect, by: "user" } }, async ({ viewer, body }) => {
  await collaborate(viewer, body);
  return { sent: true };
});

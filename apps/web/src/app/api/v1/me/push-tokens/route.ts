import { route } from "@ysb/core/http";
import { pushTokenDeleteSchema, pushTokenSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { registerPushToken, removePushToken } from "@ysb/core/services/push";

/** Register this device for push notifications (mobile app), or remove it on sign-out. */
export const POST = route({ auth: true, body: pushTokenSchema, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, body }) => registerPushToken(viewer, body));
export const DELETE = route({ auth: true, body: pushTokenDeleteSchema }, async ({ viewer, body }) => removePushToken(viewer, body.token));

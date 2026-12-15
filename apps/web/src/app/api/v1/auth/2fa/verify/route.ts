import { route } from "@ysb/core/http";
import { totpCodeSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import * as mfa from "@ysb/core/services/mfa";

/** Step-up check for this session with a 6-digit code or a recovery code. */
export const POST = route({ auth: true, body: totpCodeSchema, rateLimit: { name: "mfa", ...LIMITS.mfa, by: "user" } }, async ({ viewer, body }) => mfa.verify(viewer, body.code));

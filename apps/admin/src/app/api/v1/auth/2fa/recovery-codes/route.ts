import { route } from "@ysb/core/http";
import { totpCodeSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import * as mfa from "@ysb/core/services/mfa";

/** Replace all recovery codes (the old ones stop working). */
export const POST = route({ auth: true, body: totpCodeSchema, rateLimit: { name: "mfa", ...LIMITS.mfa, by: "user" } }, async ({ viewer, body }) => mfa.regenerateRecoveryCodes(viewer, body.code));

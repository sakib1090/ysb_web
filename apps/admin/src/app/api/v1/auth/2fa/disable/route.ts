import { route } from "@ysb/core/http";
import { totpDisableSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import * as mfa from "@ysb/core/services/mfa";

/** Turn 2FA off (members only; refused for admin accounts while the twoFA setting is on). */
export const POST = route({ auth: true, body: totpDisableSchema, rateLimit: { name: "mfa", ...LIMITS.mfa, by: "user" } }, async ({ viewer, body }) => mfa.disable(viewer, body.code, body.password));

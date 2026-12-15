import { route } from "@ysb/core/http";
import { totpCodeSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import * as mfa from "@ysb/core/services/mfa";

/** Finish setup with the first code from the app. Returns 10 single-use recovery codes, shown once. */
export const POST = route({ auth: true, body: totpCodeSchema, rateLimit: { name: "mfa", ...LIMITS.mfa, by: "user" } }, async ({ viewer, body }) => mfa.confirmSetup(viewer, body.code));

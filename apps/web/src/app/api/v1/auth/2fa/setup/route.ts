import { route } from "@ysb/core/http";
import { totpSetupSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import * as mfa from "@ysb/core/services/mfa";

/** Start setup: returns a new secret, its otpauth:// URI and a QR code. Requires the account password. */
export const POST = route({ auth: true, body: totpSetupSchema, rateLimit: { name: "mfa", ...LIMITS.mfa, by: "user" } }, async ({ viewer, body }) => mfa.beginSetup(viewer, body.password));

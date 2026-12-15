import { route } from "@ysb/core/http";
import * as mfa from "@ysb/core/services/mfa";

/** Two-factor status for the signed-in member: { enabled, required, verified, recoveryCodesLeft }. */
export const GET = route({ auth: true }, async ({ viewer }) => mfa.status(viewer));

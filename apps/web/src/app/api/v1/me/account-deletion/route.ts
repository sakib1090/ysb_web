import { route } from "@ysb/core/http";
import { deletionRequestSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { cancelDeletion, deletionStatus, requestDeletion } from "@ysb/core/services/account";

/** Self-service account deletion: schedule (30-day grace period), check, or cancel. */
export const GET = route({ auth: true }, async ({ viewer }) => deletionStatus(viewer));
export const POST = route({ auth: true, body: deletionRequestSchema, rateLimit: { name: "deletion", ...LIMITS.deletion, by: "user" } }, async ({ viewer, body }) => requestDeletion(viewer, body));
export const DELETE = route({ auth: true }, async ({ viewer }) => cancelDeletion(viewer));

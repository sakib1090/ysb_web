import { route } from "@ysb/core/http";
import { nominationSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { submitNomination } from "@ysb/core/services/member";

export const POST = route({ auth: true, body: nominationSchema, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, body }) => submitNomination(viewer, body));

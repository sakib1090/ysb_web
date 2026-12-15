import { route } from "@ysb/core/http";
import { campusApplicationSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { submitCampusApplication } from "@ysb/core/services/member";

export const POST = route({ body: campusApplicationSchema, rateLimit: { name: "campus-apply", ...LIMITS.report } }, async ({ viewer, body }) => submitCampusApplication(viewer, body));

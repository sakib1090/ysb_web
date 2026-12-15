import { route } from "@ysb/core/http";
import { ideaSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { addIdea } from "@ysb/core/services/member";

export const POST = route({ auth: true, body: ideaSchema, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, body }) => addIdea(viewer, body));

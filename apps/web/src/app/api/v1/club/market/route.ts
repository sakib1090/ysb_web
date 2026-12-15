import { route } from "@ysb/core/http";
import { marketApplySchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { applyMarket } from "@ysb/core/services/club";

export const POST = route({ auth: true, body: marketApplySchema, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, body }) => applyMarket(viewer, body));

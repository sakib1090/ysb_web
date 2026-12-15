import { route } from "@ysb/core/http";
import { businessCreateSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { createBusiness } from "@ysb/core/services/member";
import { listDirectory } from "@ysb/core/services/directory";

export const GET = route({}, async ({ query, viewer }) => listDirectory("businesses", query, !!viewer));
export const POST = route({ auth: true, permission: "business.create", body: businessCreateSchema, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, body }) => createBusiness(viewer, body));

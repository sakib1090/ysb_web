import { route } from "@ysb/core/http";
import { meOut } from "@ysb/core/services/me";

export const GET = route({}, async ({ viewer }) => ({ me: viewer ? meOut(viewer.user) : null, activeRole: viewer?.activeRole ?? null }));

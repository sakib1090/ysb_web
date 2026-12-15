import { route } from "@ysb/core/http";
import { listCases } from "@ysb/core/services/safeguarding";

/** Open safeguarding cases, most urgent first (`?status=closed` for closed ones). */
export const GET = route({ permission: "moderation.manage" }, async ({ query }) => ({ cases: await listCases(query.get("status") ?? undefined) }));

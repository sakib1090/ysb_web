import { route, oid } from "@ysb/core/http";
import { safeguardingUpdateSchema } from "@ysb/core/validators";
import { updateCase } from "@ysb/core/services/safeguarding";

export const PATCH = route({ permission: "moderation.manage", body: safeguardingUpdateSchema }, async ({ viewer, params, body }) => updateCase(viewer!, oid(params.id), body));

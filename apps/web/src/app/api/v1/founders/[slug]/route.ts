import { route } from "@ysb/core/http";
import { getRecord } from "@ysb/core/services/directory";

export const GET = route({}, async ({ params, viewer }) => getRecord("founders", params.slug, !!viewer));

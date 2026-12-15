import { route } from "@ysb/core/http";
import { listDirectory } from "@ysb/core/services/directory";

export const GET = route({}, async ({ query, viewer }) => listDirectory("opportunities", query, !!viewer));

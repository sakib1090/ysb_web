import { route } from "@ysb/core/http";
import { getCatalog } from "@ysb/core/services/catalog";

/** Public catalog. Signed-in members also see members-only profiles. */
export const GET = route({}, async ({ viewer }) => getCatalog(viewer ? "members" : "public"));

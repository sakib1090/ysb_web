import { route } from "@ysb/core/http";
import { search } from "@ysb/core/services/directory";

export const GET = route({ rateLimit: { name: "search", limit: 120, windowSec: 60 } }, async ({ query, viewer }) => search(query.get("q") ?? "", !!viewer));

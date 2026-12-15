import { route } from "@ysb/core/http";
import { getCatalog } from "@ysb/core/services/catalog";

/** Names and lists some admin screens need (clubs, institutions, events, award categories). Staff only. */
export const GET = route({ auth: true }, async () => getCatalog("members"));

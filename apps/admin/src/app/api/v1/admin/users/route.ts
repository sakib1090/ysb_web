import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";

export const GET = route({ permission: "users.manage" }, async ({ query }) => admin.listUsers(query.get("q") ?? "", query.get("role") ?? ""));

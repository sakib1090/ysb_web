import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";

export const GET = route({ permission: "audit.view" }, async ({ query }) => admin.listAudit(query.get("q") ?? ""));

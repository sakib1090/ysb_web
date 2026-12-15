import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";

export const GET = route({ permission: "moderation.manage" }, async () => admin.listReports());

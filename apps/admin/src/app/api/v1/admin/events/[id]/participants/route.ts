import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";

export const GET = route({ permission: ["events.manage", "events.attendance"] }, async ({ params }) => admin.participants(params.id));

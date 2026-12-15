import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";
import { eventCreateSchema } from "@ysb/core/validators";

export const GET = route({ permission: "events.manage" }, async () => admin.listEvents());
export const POST = route({ permission: "events.manage", body: eventCreateSchema }, async ({ viewer, body }) => admin.createEvent(viewer!, body));

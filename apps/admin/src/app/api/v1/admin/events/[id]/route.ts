import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";
import { eventUpdateSchema } from "@ysb/core/validators";

export const PATCH = route({ permission: "events.manage", body: eventUpdateSchema }, async ({ viewer, params, body }) => {
  await admin.updateEvent(viewer!, params.id, body);
  return { saved: true };
});

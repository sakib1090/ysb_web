import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";
import { userStatusSchema } from "@ysb/core/validators";

export const PATCH = route({ permission: "users.manage", body: userStatusSchema }, async ({ viewer, params, body }) => {
  await admin.setUserStatus(viewer!, params.id, body.status, body.reason);
  return { saved: true };
});

import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";
import { nominationStatusSchema } from "@ysb/core/validators";

export const PATCH = route({ permission: "awards.manage", body: nominationStatusSchema }, async ({ viewer, params, body }) => {
  await admin.setNominationStatus(viewer!, params.id, body.status);
  return { saved: true };
});

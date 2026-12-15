import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";
import { juryAssignSchema } from "@ysb/core/validators";

export const POST = route({ permission: "awards.manage", body: juryAssignSchema }, async ({ viewer, body }) => {
  await admin.assignJury(viewer!, body.juryId, body.nominationId);
  return { assigned: true };
});

import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";
import { moderationSchema } from "@ysb/core/validators";

export const POST = route({ permission: "moderation.manage", body: moderationSchema }, async ({ viewer, params, body }) => {
  await admin.moderate(viewer!, params.id, body.action, body.note);
  return { saved: true };
});

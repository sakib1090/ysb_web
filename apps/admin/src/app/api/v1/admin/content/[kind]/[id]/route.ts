import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";
import { contentKind, contentStatusSchema, contentUpsertSchema } from "@ysb/core/validators";

export const PATCH = route({ permission: "content.publish", body: contentStatusSchema }, async ({ viewer, params, body }) => {
  await admin.setContentStatus(viewer!, contentKind.parse(params.kind), params.id, body.status);
  return { saved: true };
});
export const PUT = route({ permission: "content.publish", body: contentUpsertSchema }, async ({ viewer, params, body }) => admin.upsertContent(viewer!, params.id, { ...body, kind: contentKind.parse(params.kind) }));

import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";
import { campusDecisionSchema } from "@ysb/core/validators";

export const PATCH = route({ permission: "campus.applications.review", body: campusDecisionSchema }, async ({ viewer, params, body }) => {
  await admin.decideCampusApplication(viewer!, params.id, body.status, body.note);
  return { saved: true };
});

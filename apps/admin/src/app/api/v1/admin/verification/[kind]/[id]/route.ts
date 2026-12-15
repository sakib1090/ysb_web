import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";
import { verificationDecisionSchema } from "@ysb/core/validators";
import { notFound } from "@ysb/core/http";

export const POST = route({ permission: "verification.decide", body: verificationDecisionSchema }, async ({ viewer, params, body }) => {
  if (!["founders", "businesses", "mentors"].includes(params.kind)) throw notFound();
  await admin.decideVerification(viewer!, params.kind as "founders", params.id, body.status, body.note);
  return { saved: true };
});

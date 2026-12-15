import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";
import { notFound } from "@ysb/core/http";

export const GET = route({ permission: "verification.decide" }, async ({ params }) => {
  if (!["founders", "businesses", "mentors"].includes(params.kind)) throw notFound();
  return admin.verificationQueue(params.kind as "founders");
});

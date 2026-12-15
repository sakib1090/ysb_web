import { route } from "@ysb/core/http";
import { committeeChangeSchema } from "@ysb/core/validators";
import { requestCommitteeChange } from "@ysb/core/services/club";

export const POST = route({ auth: true, permission: "club.manage_members", body: committeeChangeSchema }, async ({ viewer, body }) => {
  await requestCommitteeChange(viewer, body.note);
  return { sent: true };
});

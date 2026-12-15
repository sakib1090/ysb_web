import { route } from "@ysb/core/http";
import { clubMemberUpdateSchema } from "@ysb/core/validators";
import { removeMember, setMemberStatus } from "@ysb/core/services/club";

export const PATCH = route({ auth: true, permission: "club.manage_members", body: clubMemberUpdateSchema }, async ({ viewer, params, body }) => {
  await setMemberStatus(viewer, params.id, body.status);
  return { saved: true };
});
export const DELETE = route({ auth: true, permission: "club.manage_members" }, async ({ viewer, params }) => {
  await removeMember(viewer, params.id);
  return { removed: true };
});

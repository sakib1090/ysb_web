import { route } from "@ysb/core/http";
import { teamMemberSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { addTeamMember, removeTeamMember } from "@ysb/core/services/member";
import { badRequest } from "@ysb/core/http";

export const POST = route({ auth: true, body: teamMemberSchema, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, params, body }) => {
  await addTeamMember(viewer, params.id, body);
  return { saved: true };
});
export const DELETE = route({ auth: true, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, params, query }) => {
  const name = query.get("name")?.trim();
  if (!name) throw badRequest("Missing team member name.");
  await removeTeamMember(viewer, params.id, name);
  return { removed: true };
});

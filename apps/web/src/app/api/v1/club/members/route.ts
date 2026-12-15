import { route } from "@ysb/core/http";
import { clubMemberCreateSchema } from "@ysb/core/validators";
import { addMember } from "@ysb/core/services/club";

export const POST = route({ auth: true, permission: "club.manage_members", body: clubMemberCreateSchema }, async ({ viewer, body }) => addMember(viewer, body));

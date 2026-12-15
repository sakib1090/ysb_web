import { route } from "@ysb/core/http";
import * as admin from "@ysb/core/services/admin";
import { userRolesSchema } from "@ysb/core/validators";

export const PUT = route({ permission: "roles.manage", body: userRolesSchema }, async ({ viewer, params, body }) => admin.setUserRoles(viewer!, params.id, body.roles));

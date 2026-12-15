import { route } from "@ysb/core/http";
import { PERMISSIONS, ROLE_PERMISSIONS } from "@ysb/core/auth/permissions";

export const GET = route({ permission: "roles.manage" }, async () => ({ permissions: PERMISSIONS, roles: ROLE_PERMISSIONS }));

import { route } from "@ysb/core/http";

/** The signed-in staff member (null when signed out). Permissions are listed so the panel can tailor its menus. */
export const GET = route({}, async ({ viewer }) =>
  viewer ? { me: { id: viewer.user._id.toHexString(), name: viewer.user.name, email: viewer.user.email, roles: viewer.roles, perms: [...viewer.perms].sort() } } : { me: null },
);

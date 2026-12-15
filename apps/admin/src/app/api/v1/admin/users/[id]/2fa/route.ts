import { route, oid } from "@ysb/core/http";
import * as mfa from "@ysb/core/services/mfa";

/** Reset a member's two-factor authentication after they lose their phone. Signs them out everywhere. */
export const DELETE = route({ permission: "roles.manage" }, async ({ viewer, params }) => mfa.adminReset(viewer!, oid(params.id)));

import { route } from "@ysb/core/http";
import { marketUpdateSchema } from "@ysb/core/validators";
import { updateStall } from "@ysb/core/services/club";

export const PATCH = route({ auth: true, permission: "club.market.manage", body: marketUpdateSchema }, async ({ viewer, params, body }) => {
  await updateStall(viewer, params.id, body);
  return { saved: true };
});

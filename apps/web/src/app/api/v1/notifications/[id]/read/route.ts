import { route } from "@ysb/core/http";
import { markRead } from "@ysb/core/services/member";

export const POST = route({ auth: true }, async ({ viewer, params }) => {
  await markRead(viewer, params.id === "all" ? "all" : params.id);
  return { read: true };
});

import { route } from "@ysb/core/http";
import { connectSchema } from "@ysb/core/validators";
import { LIMITS } from "@ysb/core/auth/rate-limit";
import { cancelConnect, connect, removeConnection } from "@ysb/core/services/member";

export const POST = route({ auth: true, permission: "directory.view", body: connectSchema, rateLimit: { name: "connect", ...LIMITS.connect, by: "user" } }, async ({ viewer, params, body }) => {
  await connect(viewer, params.key, body.note);
  return { saved: true };
});
/** ?mode=cancel withdraws a pending request; ?mode=remove removes an accepted connection. */
export const DELETE = route({ auth: true, rateLimit: { name: "write", ...LIMITS.write, by: "user" } }, async ({ viewer, params, query }) => {
  if (query.get("mode") === "remove") await removeConnection(viewer, params.key);
  else await cancelConnect(viewer, params.key);
  return { saved: true };
});

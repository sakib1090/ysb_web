import { z } from "zod";
import { route } from "@ysb/core/http";
import { captureException } from "@ysb/core/monitoring";

const schema = z.object({ message: z.string().max(500), digest: z.string().max(100).optional(), path: z.string().max(300).optional(), stack: z.string().max(4000).optional() }).strict();

/** Browser error boundary reports (no personal data). Rate-limited per IP. */
export const POST = route({ body: schema, rateLimit: { name: "client-errors", limit: 20, windowSec: 3600 } }, async ({ body, viewer }) => {
  const e = new Error(body.message);
  e.name = "ClientError";
  e.stack = body.stack;
  captureException(e, { source: "client", route: body.path, userId: viewer?.user._id.toHexString(), extra: { digest: body.digest } });
  return { received: true };
});

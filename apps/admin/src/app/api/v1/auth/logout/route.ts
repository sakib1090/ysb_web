import { route } from "@ysb/core/http";
import { clearCookieHeader, revokeSession, tokenFromRequest } from "@ysb/core/auth/session";

export const POST = route({}, async ({ req }) => {
  const { token } = tokenFromRequest(req);
  if (token) await revokeSession(token);
  return Response.json({ ok: true, data: null }, { headers: { "Set-Cookie": clearCookieHeader(), "Cache-Control": "no-store" } });
});

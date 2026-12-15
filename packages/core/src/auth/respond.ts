import "server-only";
import type { UserDoc } from "../db/types";
import { cookieHeader, isAdminApp } from "./session";
import { appEnv } from "../env";
import { meOut } from "../services/me";

/**
 * Mobile clients (x-ysb-client: mobile) receive the token in the body for SecureStore; web gets an httpOnly
 * cookie. The Admin Panel always creates "admin" sessions in a cookie; outside production, scripts and tests can
 * ask for the token instead with `x-ysb-client: script`.
 */
export const clientKind = (req: Request): "web" | "mobile" | "admin" => (isAdminApp() ? "admin" : req.headers.get("x-ysb-client") === "mobile" ? "mobile" : "web");

export function sessionResponse(req: Request, user: UserDoc, token: string, extra: Record<string, unknown> = {}) {
  const kind = clientKind(req);
  const mobile = kind === "mobile" || (kind === "admin" && req.headers.get("x-ysb-client") === "script" && appEnv() !== "production");
  return Response.json(
    { ok: true, data: { me: meOut(user), ...(mobile ? { token } : {}), ...extra } },
    { headers: { "Cache-Control": "no-store", ...(mobile ? {} : { "Set-Cookie": cookieHeader(token) }) } },
  );
}

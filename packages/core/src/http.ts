import "server-only";
import { ObjectId } from "mongodb";
import { ZodError, type ZodType } from "zod";
import { DatabaseConfigError } from "./db/client";
import { viewerFromRequest, type Viewer } from "./auth/session";
import { ADMIN_PERMISSIONS, type Permission } from "./auth/permissions";
import { hit } from "./auth/rate-limit";
import { captureException } from "./monitoring";

/** Consistent API envelope: `{ ok: true, data }` or `{ ok: false, error: { code, message, fields? } }`. */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}
export const badRequest = (m: string, fields?: Record<string, string>) => new ApiError(400, "bad_request", m, fields);
export const unauthorized = (m = "Please log in to continue.") => new ApiError(401, "unauthorized", m);
export const forbidden = (m = "You don't have permission to do that.") => new ApiError(403, "forbidden", m);
export const notFound = (m = "Not found.") => new ApiError(404, "not_found", m);
export const conflict = (m: string) => new ApiError(409, "conflict", m);

export function json(data: unknown, init: ResponseInit = {}) {
  return Response.json({ ok: true, data }, { ...init, headers: { "Cache-Control": "no-store", ...init.headers } });
}

function errorResponse(e: unknown) {
  if (e instanceof ApiError) return Response.json({ ok: false, error: { code: e.code, message: e.message, fields: e.fields } }, { status: e.status, headers: { "Cache-Control": "no-store" } });
  if (e instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const i of e.issues) fields[i.path.join(".") || "_"] ??= i.message;
    return Response.json({ ok: false, error: { code: "validation_failed", message: "Please check the highlighted fields.", fields } }, { status: 422 });
  }
  if (e instanceof DatabaseConfigError) {
    console.error("[api]", e.message);
    return Response.json({ ok: false, error: { code: "database_unavailable", message: "The service is not configured. Please try again later." } }, { status: 503 });
  }
  const err = e as { code?: number; name?: string };
  if (err?.code === 11000) return Response.json({ ok: false, error: { code: "conflict", message: "That record already exists." } }, { status: 409 });
  if (err?.name === "MongoServerSelectionError" || err?.name === "MongoNetworkError") {
    console.error("[api] database unreachable", e);
    return Response.json({ ok: false, error: { code: "database_unavailable", message: "We couldn't reach the database. Please try again shortly." } }, { status: 503 });
  }
  captureException(e, { source: "server" });
  return Response.json({ ok: false, error: { code: "internal", message: "Something went wrong. Please try again." } }, { status: 500 });
}

export function clientIp(req: Request) {
  return (req.headers.get("x-forwarded-for")?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "unknown").trim();
}

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const MAX_BODY = 256 * 1024;

/**
 * Cookie-authenticated mutations must come from our own origin (CSRF defence in depth on top of SameSite=Lax).
 * Bearer-token (mobile) requests are not ambient credentials and are exempt.
 */
export function assertSameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const allowed = new Set([new URL(req.url).origin, ...(process.env.ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean)]);
  if (process.env.APP_URL) allowed.add(new URL(process.env.APP_URL).origin);
  if (origin) {
    if (!allowed.has(origin)) throw forbidden("Cross-site request blocked.");
    return;
  }
  const client = req.headers.get("x-ysb-client");
  if (client !== "web" && client !== "admin") throw forbidden("Missing client header.");
}

type Ctx<B, A extends boolean> = {
  req: Request;
  params: Record<string, string>;
  body: B;
  viewer: A extends true ? Viewer : Viewer | null;
  ip: string;
  query: URLSearchParams;
};

type Opts<B, A extends boolean> = {
  auth?: A;
  permission?: Permission | Permission[]; // any-of
  body?: ZodType<B>;
  rateLimit?: { name: string; limit: number; windowSec: number; by?: "ip" | "user" };
};

/** Wrap a Next.js route handler with auth, permission, validation, rate limiting and error handling. */
export function route<B = undefined, A extends boolean = false>(opts: Opts<B, A>, fn: (ctx: Ctx<B, A>) => Promise<Response | unknown>) {
  return async (req: Request, segment: { params: Promise<Record<string, string>> }) => {
    try {
      const params = (await segment?.params) ?? {};
      const ip = clientIp(req);
      const viewer = await viewerFromRequest(req);
      if (opts.auth && !viewer) throw unauthorized();
      if (MUTATING.has(req.method) && viewer?.via === "cookie") assertSameOrigin(req);
      if (opts.permission) {
        const need = Array.isArray(opts.permission) ? opts.permission : [opts.permission];
        if (!viewer) throw unauthorized();
        const granted = need.filter((p) => viewer.perms.has(p));
        if (!granted.length) throw forbidden();
        // Step-up: when the request is only allowed through an admin permission, the session must have
        // passed a two-factor check recently (services/mfa.ts). Off only if the `twoFA` setting is off.
        if (granted.every((p) => ADMIN_PERMISSIONS.includes(p))) {
          const { mfaFresh, mfaRequired } = await import("./services/mfa");
          if (!mfaFresh(viewer) && (await mfaRequired(viewer))) {
            throw new ApiError(403, "mfa_required", viewer.user.totp?.enabledAt ? "Enter your two-factor code to continue." : "Set up two-factor authentication to use admin tools.");
          }
        }
      }
      if (opts.rateLimit) {
        const who = opts.rateLimit.by === "user" && viewer ? viewer.user._id.toHexString() : ip;
        const r = await hit(`${opts.rateLimit.name}:${who}`, opts.rateLimit.limit, opts.rateLimit.windowSec);
        if (!r.ok) return Response.json({ ok: false, error: { code: "rate_limited", message: "Too many attempts. Please wait and try again." } }, { status: 429, headers: { "Retry-After": String(r.retryAfter) } });
      }
      let body = undefined as B;
      if (opts.body) {
        const len = Number(req.headers.get("content-length") ?? 0);
        if (len > MAX_BODY) throw new ApiError(413, "too_large", "Request is too large.");
        let raw: unknown = {};
        const text = await req.text();
        if (text.length > MAX_BODY) throw new ApiError(413, "too_large", "Request is too large.");
        if (text) {
          try {
            raw = JSON.parse(text);
          } catch {
            throw badRequest("Malformed JSON.");
          }
        }
        body = opts.body.parse(raw);
      }
      const out = await fn({ req, params, body, viewer: viewer as Ctx<B, A>["viewer"], ip, query: new URL(req.url).searchParams });
      return out instanceof Response ? out : json(out ?? null);
    } catch (e) {
      return errorResponse(e);
    }
  };
}

/** Parse a 24-hex ObjectId from a URL param or throw 404. */
export function oid(v: string | undefined | null): ObjectId {
  if (!v || !ObjectId.isValid(v) || v.length !== 24) throw notFound();
  return new ObjectId(v);
}

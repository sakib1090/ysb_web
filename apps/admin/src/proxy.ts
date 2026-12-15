import { NextResponse, type NextRequest } from "next/server";
import { buildCsp, cspHeaderName, originsOf } from "@ysb/core/csp";

/** Per-request CSP nonce for the Admin Panel (same policy as the website; uploads go straight to storage). */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const storage = originsOf([process.env.STORAGE_ENDPOINT, process.env.STORAGE_PUBLIC_BASE_URL]);
  const sentry = originsOf([process.env.NEXT_PUBLIC_SENTRY_DSN]);
  const https = request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  const csp = buildCsp(nonce, { dev: process.env.NODE_ENV === "development", https, extraConnect: [...storage, ...sentry], extraImg: storage });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("x-pathname", request.nextUrl.pathname + request.nextUrl.search);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set(cspHeaderName(), csp);
  return response;
}

export const config = {
  matcher: [{ source: "/((?!api|_next/static|_next/image|favicon.ico|icon.svg).*)", missing: [{ type: "header", key: "next-router-prefetch" }, { type: "header", key: "purpose", value: "prefetch" }] }],
};

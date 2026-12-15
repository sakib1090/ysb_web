import { NextResponse, type NextRequest } from "next/server";
import { buildCsp, cspHeaderName, originsOf } from "@ysb/core/csp";

/**
 * Runs before every page request: generates the CSP nonce. Next.js reads the policy from the request
 * headers and adds the nonce to its own scripts during server rendering (all pages render dynamically).
 */
export function proxy(request: NextRequest) {
  // The Admin Panel moved to its own subdomain. Old bookmarks still work.
  if (request.nextUrl.pathname === "/admin" || request.nextUrl.pathname.startsWith("/admin/")) {
    const admin = (process.env.NEXT_PUBLIC_ADMIN_URL ?? "http://localhost:3001").replace(/\/$/, "");
    return NextResponse.redirect(`${admin}${request.nextUrl.pathname.replace(/^\/admin/, "") || "/"}`, 308);
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const storage = originsOf([process.env.STORAGE_ENDPOINT, process.env.STORAGE_PUBLIC_BASE_URL]);
  const sentry = originsOf([process.env.NEXT_PUBLIC_SENTRY_DSN]);
  const https = request.nextUrl.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  const csp = buildCsp(nonce, { dev: process.env.NODE_ENV === "development", https, extraConnect: [...storage, ...sentry], extraImg: storage });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set(cspHeaderName(), csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|brand/).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};

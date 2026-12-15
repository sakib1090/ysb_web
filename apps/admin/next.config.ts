import type { NextConfig } from "next";
import path from "node:path";

/**
 * YSB Admin Panel (admin.<domain>). A separate Next.js app sharing @ysb/core with the website, with its own
 * sessions (YSB_APP=admin selects the admin cookie and only accepts admin sessions; see packages/core/src/auth/session.ts).
 * Never indexed, never framed.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
  ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }] : []),
];

const nextConfig: NextConfig = {
  env: { YSB_APP: "admin" },
  trailingSlash: true,
  images: { unoptimized: true },
  transpilePackages: ["@ysb/shared", "@ysb/core", "@ysb/ui"],
  serverExternalPackages: ["mongodb", "@node-rs/argon2"],
  turbopack: { root: path.join(__dirname, "../..") },
  outputFileTracingRoot: path.join(__dirname, "../.."),
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};
export default nextConfig;

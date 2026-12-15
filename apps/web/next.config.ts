import type { NextConfig } from "next";
import path from "node:path";

// Demo banners and one-click demo logins must never be built into a production deployment.
if ((process.env.APP_ENV === "production" || process.env.VERCEL_ENV === "production") && process.env.NEXT_PUBLIC_DEMO_MODE === "true") {
  throw new Error("NEXT_PUBLIC_DEMO_MODE=true is not allowed in a production build (APP_ENV/VERCEL_ENV=production).");
}

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }] : []),
];

const nextConfig: NextConfig = {
  // Server runtime (no static export): API route handlers and MongoDB-backed pages need a Node.js server.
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

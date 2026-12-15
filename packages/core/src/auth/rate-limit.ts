import "server-only";
import { cols } from "../db/collections";

/**
 * Fixed-window rate limiter backed by MongoDB (shared by every server instance; no Redis needed).
 * Expired windows are removed by the TTL index on `rate_limits.expiresAt`.
 */
export async function hit(key: string, limit: number, windowSec: number): Promise<{ ok: boolean; remaining: number; retryAfter: number }> {
  if (process.env.RATE_LIMIT_DISABLED === "1") return { ok: true, remaining: limit, retryAfter: 0 };
  const { rateLimits } = await cols();
  const now = Date.now();
  const windowStart = Math.floor(now / (windowSec * 1000)) * windowSec * 1000;
  const _id = `${key}:${windowStart}`;
  const doc = await rateLimits.findOneAndUpdate(
    { _id },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(windowStart + windowSec * 1000 + 60_000) } },
    { upsert: true, returnDocument: "after" },
  );
  const count = doc?.count ?? 1;
  return { ok: count <= limit, remaining: Math.max(0, limit - count), retryAfter: Math.ceil((windowStart + windowSec * 1000 - now) / 1000) };
}

export const LIMITS = {
  login: { limit: 10, windowSec: 15 * 60 },
  loginEmail: { limit: 5, windowSec: 15 * 60 },
  register: { limit: 5, windowSec: 60 * 60 },
  passwordReset: { limit: 5, windowSec: 60 * 60 },
  write: { limit: 120, windowSec: 60 },
  report: { limit: 10, windowSec: 60 * 60 },
  connect: { limit: 40, windowSec: 60 * 60 },
  mfa: { limit: 6, windowSec: 15 * 60 },
  upload: { limit: 30, windowSec: 60 * 60 },
  deletion: { limit: 5, windowSec: 60 * 60 },
} as const;

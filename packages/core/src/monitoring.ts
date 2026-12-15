/**
 * Error reporting without a vendor SDK: every captured error is written as one JSON log line, and sent to
 * Sentry when SENTRY_DSN is set (Sentry's envelope endpoint, fire-and-forget with a 2-second timeout).
 * Personal data is not attached: no request bodies, cookies or user names — only ids, route and message.
 */
type Ctx = { route?: string; method?: string; userId?: string; source?: "server" | "client" | "job"; extra?: Record<string, unknown> };

function parseDsn(dsn: string) {
  try {
    const u = new URL(dsn);
    const projectId = u.pathname.replace(/^\//, "");
    if (!u.username || !projectId) return null;
    return { key: u.username, endpoint: `${u.protocol}//${u.host}/api/${projectId}/envelope/` };
  } catch {
    return null;
  }
}

export function captureException(err: unknown, ctx: Ctx = {}) {
  const e = err instanceof Error ? err : new Error(String(err));
  const line = { level: "error", at: new Date().toISOString(), source: ctx.source ?? "server", route: ctx.route, method: ctx.method, userId: ctx.userId, name: e.name, message: e.message.slice(0, 500), stack: e.stack?.split("\n").slice(0, 8).join("\n") };
  console.error(JSON.stringify(line));
  const dsn = process.env.SENTRY_DSN && parseDsn(process.env.SENTRY_DSN);
  if (!dsn) return;
  const eventId = crypto.randomUUID().replace(/-/g, "");
  const event = {
    event_id: eventId,
    timestamp: Date.now() / 1000,
    platform: "node",
    level: "error",
    environment: process.env.APP_ENV ?? process.env.NODE_ENV,
    release: process.env.APP_VERSION,
    tags: { source: line.source, route: ctx.route ?? "" },
    user: ctx.userId ? { id: ctx.userId } : undefined,
    exception: { values: [{ type: e.name, value: line.message, stacktrace: undefined }] },
    extra: { stack: line.stack, ...(ctx.extra ?? {}) },
  };
  const body = `${JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString() })}\n${JSON.stringify({ type: "event" })}\n${JSON.stringify(event)}\n`;
  void fetch(dsn.endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-sentry-envelope", "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${dsn.key}, sentry_client=ysb/1.0` },
    body,
    signal: AbortSignal.timeout(2000),
  }).catch(() => {});
}

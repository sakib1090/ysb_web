/**
 * Calls Next.js route handlers in-process with real Request objects against a real MongoDB.
 * Each test run uses its own throw-away database (dropped afterwards).
 */
export type Handler = (req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>;
export type Res<T = any> = { status: number; body: { ok: boolean; data: T; error?: { code: string; message: string; fields?: Record<string, string> } }; headers: Headers };

export async function call<T = any>(
  handler: Handler,
  method: string,
  opts: { path?: string; params?: Record<string, string>; body?: unknown; token?: string; cookie?: string; headers?: Record<string, string> } = {},
): Promise<Res<T>> {
  const headers: Record<string, string> = { "x-ysb-client": opts.cookie ? "web" : "mobile", ...opts.headers };
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  if (opts.token) headers.authorization = `Bearer ${opts.token}`;
  if (opts.cookie) headers.cookie = opts.cookie;
  const req = new Request(`http://localhost:3000/api/v1${opts.path ?? "/x/"}`, { method, headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) });
  const r = await handler(req, { params: Promise.resolve(opts.params ?? {}) });
  const text = await r.text();
  let body: Res<T>["body"];
  try {
    body = JSON.parse(text);
  } catch {
    body = { ok: r.ok, data: text as unknown as T };
  }
  return { status: r.status, body, headers: r.headers };
}

export const dob = (yearsAgo: number) => {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - yearsAgo);
  d.setUTCDate(d.getUTCDate() - 3);
  return d.toISOString().slice(0, 10);
};

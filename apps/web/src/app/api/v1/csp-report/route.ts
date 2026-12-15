import { clientIp } from "@ysb/core/http";
import { hit } from "@ysb/core/auth/rate-limit";

/** Receives Content-Security-Policy violation reports (logged, rate-limited per IP, never stored). */
export async function POST(req: Request) {
  try {
    const r = await hit(`csp:${clientIp(req)}`, 30, 3600).catch(() => ({ ok: true }));
    if (!r.ok) return new Response(null, { status: 204 });
    const text = (await req.text()).slice(0, 4000);
    const body = JSON.parse(text || "{}") as { "csp-report"?: Record<string, unknown> };
    const rep = (body["csp-report"] ?? body) as Record<string, unknown>;
    console.warn(JSON.stringify({ level: "warn", kind: "csp-violation", directive: rep["violated-directive"] ?? rep["effective-directive"], blocked: String(rep["blocked-uri"] ?? "").slice(0, 200), page: String(rep["document-uri"] ?? "").slice(0, 200) }));
  } catch {
    /* malformed reports are ignored */
  }
  return new Response(null, { status: 204 });
}

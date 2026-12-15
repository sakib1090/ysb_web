/**
 * Content-Security-Policy with a fresh nonce per page request (set by src/proxy.ts).
 * Scripts: only those carrying the nonce, plus what they load ('strict-dynamic').
 * Styles: stylesheets from our origin and nonce'd <style> tags; inline `style=""` attributes are allowed
 * through `style-src-attr` because charts and layout components set them.
 * CSP_MODE=report-only sends the policy as Content-Security-Policy-Report-Only (use it for the first week
 * after a change, then switch back to the default `enforce`).
 */
export function buildCsp(nonce: string, opts: { dev?: boolean; https?: boolean; extraConnect?: string[]; extraImg?: string[] } = {}) {
  const dev = !!opts.dev;
  const connect = ["'self'", ...(opts.extraConnect ?? []), ...(dev ? ["ws:", "wss:"] : [])];
  const img = ["'self'", "data:", "blob:", ...(opts.extraImg ?? [])];
  const directives: [string, string[]][] = [
    ["default-src", ["'self'"]],
    ["script-src", ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...(dev ? ["'unsafe-eval'"] : [])]],
    ["style-src", dev ? ["'self'", "'unsafe-inline'"] : ["'self'", `'nonce-${nonce}'`]],
    ["style-src-attr", ["'unsafe-inline'"]],
    ["img-src", img],
    ["font-src", ["'self'", "data:"]],
    ["connect-src", connect],
    ["media-src", ["'self'"]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
    ["frame-ancestors", ["'none'"]],
    // CMS video sections embed only these privacy-enhanced players.
    ["frame-src", ["https://www.youtube-nocookie.com", "https://player.vimeo.com"]],
    ["manifest-src", ["'self'"]],
    ["worker-src", ["'self'", "blob:"]],
    ["report-uri", ["/api/v1/csp-report/"]],
  ];
  const parts = directives.map(([k, v]) => `${k} ${[...new Set(v)].join(" ")}`);
  // Only over HTTPS: on plain-HTTP hosts (local `npm start`) it would rewrite asset URLs to https and break the page.
  if (!dev && opts.https !== false) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}

export const cspHeaderName = () => (process.env.CSP_MODE === "report-only" ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy");

/** Origins of a list of URLs, ignoring empty or malformed values. */
export function originsOf(urls: (string | undefined)[]) {
  const out: string[] = [];
  for (const u of urls) {
    if (!u) continue;
    try {
      out.push(new URL(u).origin);
    } catch {
      /* ignore */
    }
  }
  return out;
}

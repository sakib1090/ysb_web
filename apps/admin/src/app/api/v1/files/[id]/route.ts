import { route, oid } from "@ysb/core/http";
import { deleteFile, fileUrl } from "@ysb/core/services/files";

/**
 * Redirect to a short-lived download URL (or the CDN URL for public files). `?json=1` returns the URL instead.
 * Private files need the owner or a reviewer; others get 404. The Admin Panel uses it to show media.
 */
export const GET = route({}, async ({ viewer, params, query }) => {
  const r = await fileUrl(viewer, oid(params.id));
  if (query.get("json") === "1") return { url: r.url };
  return new Response(null, { status: 302, headers: { Location: r.url, "Cache-Control": r.cacheSeconds ? `public, max-age=${r.cacheSeconds}` : "private, no-store", "Referrer-Policy": "no-referrer" } });
});

export const DELETE = route({ auth: true }, async ({ viewer, params }) => deleteFile(viewer, oid(params.id)));

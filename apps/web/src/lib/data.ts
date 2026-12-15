import "server-only";
/**
 * Server-side data access for pages (Server Components and generateMetadata).
 * The offline single-file build aliases this module to single/shims/data.ts.
 */
import type { Catalog } from "@ysb/shared";
import { getCatalog } from "@ysb/core/services/catalog";
import { viewerFromCookies } from "@ysb/core/auth/session";

export async function catalog(): Promise<Catalog> {
  const viewer = await viewerFromCookies().catch(() => null);
  return getCatalog(viewer ? "members" : "public");
}

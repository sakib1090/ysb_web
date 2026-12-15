import "server-only";
import { emptyCatalog, type Catalog, type MeState } from "@ysb/shared";
import { viewerFromCookies } from "@ysb/core/auth/session";
import { getCatalog } from "@ysb/core/services/catalog";
import { composeState } from "@ysb/core/services/me";
import { buildState, type DemoState } from "./state-shape";

/**
 * Loads the data the client store starts with (public catalog + the signed-in member's state).
 * Failures are surfaced as an error message — never replaced with demo data.
 */
export async function loadInitialState(): Promise<DemoState> {
  let catalog: Catalog | null = null;
  let me: MeState | null = null;
  let error: string | null = null;
  try {
    const viewer = await viewerFromCookies();
    [catalog, me] = await Promise.all([getCatalog(viewer ? "members" : "public"), viewer ? composeState(viewer) : Promise.resolve(null)]);
  } catch (e) {
    console.error("[layout] could not load initial data", e);
    error = "We couldn't load YSB data right now. Please refresh in a moment.";
  }
  return buildState(me, catalog ?? emptyCatalog(), error);
}

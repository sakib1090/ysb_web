import { describe, expect, it } from "vitest";
import * as cms from "@admin/app/api/v1/admin/cms/[...path]/route";

/** The CMS dispatcher's routing and auth gate (no database needed: nothing passes the gate without a session). */
const hit = async (method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", path: string, headers: Record<string, string> = {}) => {
  const req = new Request(`http://localhost:3001/api/v1/admin/cms/${path}/`, { method, headers: { "x-ysb-client": "admin", origin: "http://localhost:3001", ...headers } });
  const r = await cms[method](req, { params: Promise.resolve({ path: path.split("/") }) });
  return { status: r.status, body: (await r.json()) as { ok: boolean; error?: { code: string } } };
};

describe("Admin CMS API routing", () => {
  it("needs a session for every known endpoint", async () => {
    for (const [m, p] of [["GET", "pages"], ["POST", "pages"], ["GET", "pages/64b7f0c2a1b2c3d4e5f60718"], ["PUT", "settings"], ["POST", "media/upload"], ["PUT", "navigation/header"], ["GET", "review-count"], ["POST", "revisions/64b7f0c2a1b2c3d4e5f60718/restore"]] as const) {
      const r = await hit(m, p);
      expect(r.status, `${m} ${p}`).toBe(401);
    }
  });
  it("answers 404 for unknown paths and 405 for the wrong method", async () => {
    expect((await hit("GET", "nothing-here")).status).toBe(404);
    expect((await hit("GET", "pages/a/b/c/d")).status).toBe(404);
    expect((await hit("GET", "pages/bad%20id")).status).toBe(404);
    expect((await hit("PATCH", "pages")).status).toBe(405);
    expect((await hit("DELETE", "settings")).status).toBe(405);
  });
});

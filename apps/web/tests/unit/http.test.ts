import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ApiError, assertSameOrigin, route } from "@ysb/core/http";
import { DatabaseConfigError } from "@ysb/core/db/client";

const ctx = { params: Promise.resolve({}) };
const req = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
  new Request("http://localhost:3000/api/v1/test/", { method, headers: { "content-type": "application/json", ...headers }, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });

describe("route() wrapper", () => {
  it("returns 401 for protected routes without a session (no DB call needed)", async () => {
    const h = route({ auth: true }, async () => "secret");
    const r = await h(req("GET"), ctx);
    expect(r.status).toBe(401);
    expect((await r.json()).ok).toBe(false);
  });
  it("returns 401 for permission-gated routes without a session", async () => {
    const h = route({ permission: "audit.view" }, async () => "secret");
    expect((await h(req("GET"), ctx)).status).toBe(401);
  });
  it("validates bodies with field errors (422)", async () => {
    const h = route({ body: z.object({ name: z.string().min(3) }).strict() }, async ({ body }) => body);
    const r = await h(req("POST", { name: "x" }), ctx);
    expect(r.status).toBe(422);
    expect((await r.json()).error.fields.name).toBeTruthy();
    const ok = await h(req("POST", { name: "valid" }), ctx);
    expect(await ok.json()).toEqual({ ok: true, data: { name: "valid" } });
  });
  it("rejects unknown body keys", async () => {
    const h = route({ body: z.object({ name: z.string() }).strict() }, async () => null);
    expect((await h(req("POST", { name: "a", role: "national_admin" }), ctx)).status).toBe(422);
  });
  it("rejects malformed JSON with 400", async () => {
    const h = route({ body: z.object({}).strict() }, async () => null);
    expect((await h(req("POST", "{nope"), ctx)).status).toBe(400);
  });
  it("maps ApiError, missing config and duplicate keys", async () => {
    expect((await route({}, async () => { throw new ApiError(409, "conflict", "dup"); })(req("GET"), ctx)).status).toBe(409);
    expect((await route({}, async () => { throw new DatabaseConfigError("no url"); })(req("GET"), ctx)).status).toBe(503);
    expect((await route({}, async () => { throw Object.assign(new Error("E11000"), { code: 11000 }); })(req("GET"), ctx)).status).toBe(409);
    const r = await route({}, async () => { throw new Error("boom with internals"); })(req("GET"), ctx);
    expect(r.status).toBe(500);
    expect(JSON.stringify(await r.json())).not.toContain("internals");
  });
});

describe("CSRF origin check for cookie sessions", () => {
  it("allows same-origin and blocks cross-site", () => {
    expect(() => assertSameOrigin(req("POST", {}, { origin: "http://localhost:3000" }))).not.toThrow();
    expect(() => assertSameOrigin(req("POST", {}, { origin: "https://evil.example" }))).toThrow();
  });
  it("requires the client header when no Origin is sent", () => {
    expect(() => assertSameOrigin(req("POST", {}))).toThrow();
    expect(() => assertSameOrigin(req("POST", {}, { "x-ysb-client": "web" }))).not.toThrow();
  });
});

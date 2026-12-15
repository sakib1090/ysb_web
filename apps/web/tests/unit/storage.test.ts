import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { presignGet, presignPut, resetStorageConfig, storageConfigured } from "@ysb/core/files/storage";

describe("presigned storage URLs", () => {
  const saved = { ...process.env };
  beforeAll(() => {
    Object.assign(process.env, { STORAGE_ENDPOINT: "https://acc.r2.cloudflarestorage.com", STORAGE_BUCKET: "ysb-files", STORAGE_ACCESS_KEY_ID: "AKIDEXAMPLE", STORAGE_SECRET_ACCESS_KEY: "secret", STORAGE_REGION: "auto" });
    resetStorageConfig();
  });
  afterAll(() => {
    process.env = saved;
    resetStorageConfig();
  });
  it("signs a 5-minute PUT that pins the content type", async () => {
    expect(storageConfigured()).toBe(true);
    const r = await presignPut("private/pitch_deck/2026-12/abc.pdf", "application/pdf", 300);
    const u = new URL(r.url);
    expect(u.origin + u.pathname).toBe("https://acc.r2.cloudflarestorage.com/ysb-files/private/pitch_deck/2026-12/abc.pdf");
    expect(u.searchParams.get("X-Amz-Expires")).toBe("300");
    expect(u.searchParams.get("X-Amz-Signature")).toMatch(/^[0-9a-f]{64}$/);
    expect(u.searchParams.get("X-Amz-SignedHeaders")).toContain("content-type");
    expect(r.headers["Content-Type"]).toBe("application/pdf");
  });
  it("signs a GET with a safe download name", async () => {
    const url = new URL(await presignGet("k.pdf", { downloadName: 'deck"; x.pdf' }));
    expect(url.searchParams.get("response-content-disposition")).toBe('attachment; filename="deck__ x.pdf"');
    expect(url.searchParams.get("X-Amz-Signature")).toBeTruthy();
  });
});

import { describe, expect, it } from "vitest";
import { hashPassword, newToken, sha256, ticketCode, verifyPassword } from "@ysb/core/auth/crypto";
import { toCSV } from "@ysb/core/services/admin";

describe("crypto helpers", () => {
  it("hashes passwords with argon2id and verifies them", async () => {
    const h = await hashPassword("correct horse battery");
    expect(h.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(h, "correct horse battery")).toBe(true);
    expect(await verifyPassword(h, "wrong")).toBe(false);
    expect(await verifyPassword(null, "anything")).toBe(false);
  });
  it("creates long random tokens and stores only hashes", () => {
    const t = newToken();
    expect(t.length).toBeGreaterThanOrEqual(43);
    expect(newToken()).not.toBe(t);
    expect(sha256(t)).toMatch(/^[0-9a-f]{64}$/);
  });
  it("ticket codes are readable and unambiguous", () => {
    expect(ticketCode()).toMatch(/^YSB-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  });
  it("CSV export neutralises spreadsheet formulas", () => {
    const csv = toCSV([["=HYPERLINK(\"x\")", "+1", "safe", 'quote "here"']]);
    expect(csv).toBe(`"'=HYPERLINK(""x"")","'+1","safe","quote ""here"""`);
  });
});

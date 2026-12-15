import { describe, expect, it } from "vitest";
import { base32Decode, base32Encode, decryptSecret, encryptSecret, generateRecoveryCodes, hashRecoveryCode, hotp, otpauthUri, verifyTotp } from "@ysb/core/auth/totp";

// RFC 6238 Appendix B test secret ("12345678901234567890"), SHA-1, 8-digit vectors truncated to 6 digits.
const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890"));

describe("TOTP (RFC 6238)", () => {
  it("round-trips base32", () => {
    const b = Buffer.from("any bytes \u0000\u00ff");
    expect(Buffer.from(base32Decode(base32Encode(b))).equals(b)).toBe(true);
  });
  it("matches the RFC test vectors", () => {
    // T = 59 s → 94287082, T = 1111111109 → 07081804, T = 1234567890 → 89005924 (last 6 digits)
    expect(hotp(RFC_SECRET, Math.floor(59 / 30))).toBe("287082");
    expect(hotp(RFC_SECRET, Math.floor(1111111109 / 30))).toBe("081804");
    expect(hotp(RFC_SECRET, Math.floor(1234567890 / 30))).toBe("005924");
  });
  it("accepts ±1 step of clock drift and rejects older steps", () => {
    const now = 1_700_000_000_000;
    const step = Math.floor(now / 30000);
    expect(verifyTotp(RFC_SECRET, hotp(RFC_SECRET, step), { now })).toBe(step);
    expect(verifyTotp(RFC_SECRET, hotp(RFC_SECRET, step - 1), { now })).toBe(step - 1);
    expect(verifyTotp(RFC_SECRET, hotp(RFC_SECRET, step - 2), { now })).toBeNull();
    // Replay protection: a step at or before the last accepted one is refused.
    expect(verifyTotp(RFC_SECRET, hotp(RFC_SECRET, step), { now, afterStep: step })).toBeNull();
    expect(verifyTotp(RFC_SECRET, "12345", { now })).toBeNull();
  });
  it("encrypts secrets at rest (AES-GCM) and detects tampering", () => {
    const blob = encryptSecret("JBSWY3DPEHPK3PXP");
    expect(blob).not.toContain("JBSWY3DPEHPK3PXP");
    expect(decryptSecret(blob)).toBe("JBSWY3DPEHPK3PXP");
    const parts = blob.split(".");
    parts[3] = Buffer.from("tampered").toString("base64");
    expect(() => decryptSecret(parts.join("."))).toThrow();
  });
  it("makes 10 distinct recovery codes and hashes them case-insensitively", () => {
    const codes = generateRecoveryCodes();
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) expect(c).toMatch(/^[a-z0-9]{5}-[a-z0-9]{5}$/);
    expect(hashRecoveryCode(codes[0].toUpperCase())).toBe(hashRecoveryCode(codes[0]));
  });
  it("builds an otpauth URI authenticator apps understand", () => {
    expect(otpauthUri("ABC", "a@b.org")).toBe("otpauth://totp/YSB%3Aa%40b.org?secret=ABC&issuer=YSB&algorithm=SHA1&digits=6&period=30");
  });
});

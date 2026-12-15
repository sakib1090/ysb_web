import { describe, expect, it } from "vitest";
import { FILE_POLICY, safeName, sniff } from "@ysb/core/files/policy";

const PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array(32).fill(0)]);

describe("upload type sniffing", () => {
  it("recognises accepted formats from their first bytes", () => {
    expect(sniff(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("image/png");
    expect(sniff(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(sniff(bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50))).toBe("image/webp");
    expect(sniff(new TextEncoder().encode("%PDF-1.7\n"))).toBe("application/pdf");
    expect(sniff(bytes(0x50, 0x4b, 0x03, 0x04), PPTX)).toBe(PPTX);
  });
  it("rejects scripts, SVG, HTML and zips that weren't declared as decks", () => {
    expect(sniff(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'><script>"))).toBeNull();
    expect(sniff(new TextEncoder().encode("<!doctype html><script>alert(1)</script>"))).toBeNull();
    expect(sniff(bytes(0x50, 0x4b, 0x03, 0x04), "application/pdf")).toBeNull();
    expect(sniff(bytes(0x4d, 0x5a))).toBeNull(); // Windows executable
  });
  it("never accepts SVG or HTML for any purpose, and keeps documents private", () => {
    for (const p of Object.values(FILE_POLICY)) expect(p.types.some((t) => t.includes("svg") || t.includes("html"))).toBe(false);
    expect(FILE_POLICY.verification_document.visibility).toBe("private");
    expect(FILE_POLICY.pitch_deck.visibility).toBe("private");
  });
  it("strips paths and control characters from file names", () => {
    expect(safeName("../../etc/passwd")).toBe("passwd");
    expect(safeName("C:\\Users\\me\\deck\u0000.pdf")).toBe("deck.pdf");
    expect(safeName('a"b<c>.png')).toBe("abc.png");
  });
});

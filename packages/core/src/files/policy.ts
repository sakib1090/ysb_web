import type { FilePurpose } from "../db/types";

/**
 * What each upload purpose accepts. SVG and HTML are never accepted (they can carry scripts).
 * The type a client declares is checked against the file's first bytes after upload (`sniff`).
 */
export const MB = 1024 * 1024;

const IMAGES = ["image/png", "image/jpeg", "image/webp"];
const PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

export const FILE_POLICY: Record<FilePurpose, { types: string[]; maxBytes: number; visibility: "public" | "private" }> = {
  avatar: { types: IMAGES, maxBytes: 2 * MB, visibility: "public" },
  business_logo: { types: IMAGES, maxBytes: 2 * MB, visibility: "public" },
  event_image: { types: IMAGES, maxBytes: 5 * MB, visibility: "public" },
  cms_image: { types: IMAGES, maxBytes: 8 * MB, visibility: "public" },
  cms_document: { types: ["application/pdf"], maxBytes: 8 * MB, visibility: "public" },
  pitch_deck: { types: ["application/pdf", PPTX], maxBytes: 20 * MB, visibility: "private" },
  verification_document: { types: ["application/pdf", "image/png", "image/jpeg"], maxBytes: 10 * MB, visibility: "private" },
};

export const EXTENSIONS: Record<string, string> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "application/pdf": ".pdf",
  [PPTX]: ".pptx",
};

/**
 * Detect a file type from its first bytes. Returns null when the bytes match none of the accepted formats.
 * A ZIP container is reported as PPTX only when the declared type was PPTX (the container itself can't tell
 * a .pptx from any other .zip without unpacking; the download is always served as an attachment).
 */
export function sniff(head: Uint8Array, declared?: string): string | null {
  const b = (i: number) => head[i];
  const starts = (...bytes: number[]) => bytes.every((v, i) => b(i) === v);
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x52, 0x49, 0x46, 0x46) && b(8) === 0x57 && b(9) === 0x45 && b(10) === 0x42 && b(11) === 0x50) return "image/webp";
  if (starts(0x25, 0x50, 0x44, 0x46, 0x2d)) return "application/pdf"; // %PDF-
  if (starts(0x50, 0x4b, 0x03, 0x04) && declared === PPTX) return PPTX;
  return null;
}

/** Keep a safe display name: no paths, no control characters, at most 120 characters. */
export function safeName(name: string) {
  const base = name.split(/[\\/]/).pop() ?? "file";
  return base.replace(/[\u0000-\u001f\u007f"<>|:*?]/g, "").trim().slice(0, 120) || "file";
}

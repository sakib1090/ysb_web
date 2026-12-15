import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Signed preview links for unpublished content: `/preview/<token>` on the website shows the draft for
 * 30 minutes. The token names what to show and when it expires; it is signed with CMS_PREVIEW_SECRET so it
 * can't be forged or edited. Preview pages are never indexed.
 */
export type PreviewTarget = { kind: "page" | "news" | "story" | "policy"; id: string; exp: number };
export const PREVIEW_MINUTES = 30;

function secret() {
  const s = process.env.CMS_PREVIEW_SECRET;
  if (s && s.length >= 32) return s;
  const prod = process.env.APP_ENV === "production" || (!process.env.APP_ENV && process.env.NODE_ENV === "production");
  if (prod) throw new Error("CMS_PREVIEW_SECRET must be set (32+ characters) in production.");
  return createHash("sha256").update("ysb-development-preview-secret").digest("hex");
}

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");

export function signPreview(kind: PreviewTarget["kind"], id: string, now = Date.now()) {
  const body = b64(JSON.stringify({ kind, id, exp: Math.floor(now / 1000) + PREVIEW_MINUTES * 60 } satisfies PreviewTarget));
  const sig = b64(createHmac("sha256", secret()).update(body).digest());
  return `${body}.${sig}`;
}

export function verifyPreview(token: string, now = Date.now()): PreviewTarget | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const want = createHmac("sha256", secret()).update(body).digest();
  const got = Buffer.from(sig, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const t = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as PreviewTarget;
    if (!["page", "news", "story", "policy"].includes(t.kind) || !/^[a-f0-9]{24}$/.test(t.id)) return null;
    if (t.exp * 1000 < now) return null;
    return t;
  } catch {
    return null;
  }
}

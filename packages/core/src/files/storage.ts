import "server-only";
import { AwsClient } from "aws4fetch";

/**
 * S3-compatible object storage (Cloudflare R2 by default; AWS S3 works with the same settings).
 * The bucket is private. Browsers upload with a short-lived presigned PUT and download with a short-lived
 * presigned GET; the server never proxies file bytes.
 *
 *   STORAGE_ENDPOINT          https://<account-id>.r2.cloudflarestorage.com   (S3: https://s3.<region>.amazonaws.com)
 *   STORAGE_BUCKET            ysb-files
 *   STORAGE_ACCESS_KEY_ID / STORAGE_SECRET_ACCESS_KEY   (an R2 API token scoped to this bucket)
 *   STORAGE_REGION            auto (R2) or the S3 region
 *   STORAGE_PUBLIC_BASE_URL   optional CDN/custom domain for files marked public (logos, avatars, event images)
 */
export class StorageConfigError extends Error {}

type Cfg = { endpoint: string; bucket: string; region: string; client: AwsClient };
let cached: Cfg | null = null;

export function storageConfigured() {
  return Boolean(process.env.STORAGE_ENDPOINT && process.env.STORAGE_BUCKET && process.env.STORAGE_ACCESS_KEY_ID && process.env.STORAGE_SECRET_ACCESS_KEY);
}

function cfg(): Cfg {
  if (cached) return cached;
  if (!storageConfigured()) throw new StorageConfigError("File storage is not configured (STORAGE_* environment variables).");
  const region = process.env.STORAGE_REGION || "auto";
  cached = {
    endpoint: process.env.STORAGE_ENDPOINT!.replace(/\/$/, ""),
    bucket: process.env.STORAGE_BUCKET!,
    region,
    client: new AwsClient({ accessKeyId: process.env.STORAGE_ACCESS_KEY_ID!, secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY!, service: "s3", region }),
  };
  return cached;
}

/** For tests: forget cached settings after changing environment variables. */
export function resetStorageConfig() {
  cached = null;
}

const objectUrl = (key: string) => {
  const c = cfg();
  return `${c.endpoint}/${encodeURIComponent(c.bucket)}/${key.split("/").map(encodeURIComponent).join("/")}`;
};

/** Origin(s) the browser talks to for uploads/downloads, for the Content-Security-Policy. */
export function storageOrigins(): string[] {
  const out: string[] = [];
  for (const v of [process.env.STORAGE_ENDPOINT, process.env.STORAGE_PUBLIC_BASE_URL]) {
    try {
      if (v) out.push(new URL(v).origin);
    } catch {
      /* ignore malformed values */
    }
  }
  return out;
}

export async function presignPut(key: string, contentType: string, expiresSec = 300) {
  const url = new URL(objectUrl(key));
  url.searchParams.set("X-Amz-Expires", String(expiresSec));
  // Content-Type is part of the signature: the browser must upload with exactly this type.
  const signed = await cfg().client.sign(url.toString(), { method: "PUT", headers: { "content-type": contentType }, aws: { signQuery: true, allHeaders: true } });
  return { url: signed.url, headers: { "Content-Type": contentType }, expiresAt: new Date(Date.now() + expiresSec * 1000) };
}

export async function presignGet(key: string, opts: { expiresSec?: number; downloadName?: string; inline?: boolean } = {}) {
  const url = new URL(objectUrl(key));
  url.searchParams.set("X-Amz-Expires", String(opts.expiresSec ?? 300));
  if (opts.downloadName) {
    const n = opts.downloadName.replace(/[^\w.\- ]/g, "_");
    url.searchParams.set("response-content-disposition", `${opts.inline ? "inline" : "attachment"}; filename="${n}"`);
  }
  const signed = await cfg().client.sign(url.toString(), { method: "GET", aws: { signQuery: true } });
  return signed.url;
}

export function publicUrl(key: string) {
  const base = process.env.STORAGE_PUBLIC_BASE_URL;
  return base ? `${base.replace(/\/$/, "")}/${key}` : null;
}

export async function headObject(key: string): Promise<{ size: number; contentType: string | null } | null> {
  const res = await cfg().client.fetch(objectUrl(key), { method: "HEAD" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Storage HEAD failed with HTTP ${res.status}`);
  return { size: Number(res.headers.get("content-length") ?? 0), contentType: res.headers.get("content-type") };
}

/** Read the first `bytes` bytes of an object (to check its real type). */
export async function readHead(key: string, bytes = 32): Promise<Uint8Array> {
  const res = await cfg().client.fetch(objectUrl(key), { method: "GET", headers: { Range: `bytes=0-${bytes - 1}` } });
  if (!res.ok) throw new Error(`Storage GET failed with HTTP ${res.status}`);
  return new Uint8Array(await res.arrayBuffer()).slice(0, bytes);
}

export async function deleteObject(key: string) {
  const res = await cfg().client.fetch(objectUrl(key), { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error(`Storage DELETE failed with HTTP ${res.status}`);
}

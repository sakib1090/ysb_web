/**
 * Browser client for the Admin Panel's own /api/v1. Same-origin admin session cookie; every request carries
 * `x-ysb-client: admin` (checked with Origin for CSRF defence). Authorisation happens on the server only.
 */
export class ApiClientError extends Error {
  constructor(public status: number, public code: string, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}

const withSlash = (path: string) => {
  const [p, q] = path.split("?");
  return (p.endsWith("/") ? p : p + "/") + (q ? `?${q}` : "");
};

/** Called when the server says the session is gone, so the shell can show the sign-in page. */
let onSignedOut: (() => void) | null = null;
export const setSignedOutHandler = (fn: (() => void) | null) => void (onSignedOut = fn);
let onMfa: ((message: string) => void) | null = null;
export const setMfaHandler = (fn: ((message: string) => void) | null) => void (onMfa = fn);

export async function api<T = unknown>(method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(withSlash(`/api/v1${path}`), {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: { "x-ysb-client": "admin", ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiClientError(0, "network", "You appear to be offline. Check your connection and try again.");
  }
  const json = (await res.json().catch(() => null)) as { ok: boolean; data?: T; error?: { code: string; message: string; fields?: Record<string, string> } } | null;
  if (!res.ok || !json?.ok) {
    const err = new ApiClientError(res.status, json?.error?.code ?? "error", json?.error?.message ?? "Something went wrong. Please try again.", json?.error?.fields);
    if (res.status === 401 && !path.startsWith("/auth/")) onSignedOut?.();
    if (err.code === "mfa_required") onMfa?.(err.message);
    throw err;
  }
  return json.data as T;
}

export async function download(path: string, filename: string) {
  const res = await fetch(withSlash(`/api/v1${path}`), { credentials: "same-origin", cache: "no-store", headers: { "x-ysb-client": "admin" } });
  if (!res.ok) {
    const j = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new ApiClientError(res.status, "download_failed", j?.error?.message ?? "Download failed.");
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(await res.blob());
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** Upload a file straight to storage with the signed URL from the server, reporting progress (0–1). */
export function putFile(upload: { url: string; headers: Record<string, string> }, file: File, onProgress?: (p: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", upload.url);
    for (const [k, v] of Object.entries(upload.headers)) if (k.toLowerCase() !== "host" && k.toLowerCase() !== "content-length") x.setRequestHeader(k, v);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve() : reject(new ApiClientError(x.status, "upload_failed", "The upload was refused by storage. Try again.")));
    x.onerror = () => reject(new ApiClientError(0, "network", "The upload failed. Check your connection and try again."));
    x.send(file);
  });
}

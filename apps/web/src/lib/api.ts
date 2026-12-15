/**
 * Browser API client for /api/v1. Same-origin cookie session; every mutation carries the
 * `x-ysb-client: web` header (checked server-side alongside Origin for CSRF defence).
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

export async function api<T = unknown>(method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(withSlash(`/api/v1${path}`), {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: { "x-ysb-client": "web", ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiClientError(0, "network", "You appear to be offline. Check your connection and try again.");
  }
  const json = (await res.json().catch(() => null)) as { ok: boolean; data?: T; error?: { code: string; message: string; fields?: Record<string, string> } } | null;
  if (!res.ok || !json?.ok) throw new ApiClientError(res.status, json?.error?.code ?? "error", json?.error?.message ?? "Something went wrong. Please try again.", json?.error?.fields);
  return json.data as T;
}

/** Download a server-generated file (CSV/JSON) using the session cookie. */
export async function download(path: string, filename: string) {
  const res = await fetch(withSlash(`/api/v1${path}`), { credentials: "same-origin", cache: "no-store", headers: { "x-ysb-client": "web" } });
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

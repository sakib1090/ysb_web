/** Offline demo build: there is no server. Calls fail fast and callers fall back to their offline behaviour. */
export class ApiClientError extends Error {
  constructor(public status: number, public code: string, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}
export async function api<T = unknown>(_method: string, _path: string, _body?: unknown): Promise<T> {
  throw new ApiClientError(0, "offline", "Not available in the offline demo.");
}
export async function download(_path: string, _filename: string) {
  throw new ApiClientError(0, "offline", "Downloads are not available in the offline demo.");
}

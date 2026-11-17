/**
 * Shared SWR fetcher. On a failed response it throws an ApiError carrying the
 * HTTP `status` and the server's own `error` text, so the global SWR handler
 * can tell "This account is waiting for approval" from any other failure.
 */

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

interface FetcherOptions {
  /** Prefix for a server message, e.g. "Portfolio error: <text>". */
  prefix?: string;
  /** Fallback wording when the server sent no text: "<fallback> (<status>)". */
  fallback?: string;
}

export function createFetcher(opts: FetcherOptions = {}) {
  return async function fetcher<T = unknown>(url: string): Promise<T> {
    const res = await fetch(url);
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      const detail =
        (typeof body?.error === "string" && body.error) ||
        (typeof body?.detail === "string" && body.detail) ||
        "";
      const message = detail
        ? opts.prefix
          ? `${opts.prefix}: ${detail}`
          : detail
        : `${opts.fallback ?? "Request failed"} (${res.status})`;
      throw new ApiError(message, res.status);
    }
    return res.json() as Promise<T>;
  };
}

export const apiFetcher = createFetcher();

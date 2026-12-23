/**
 * Helpers for the percentage-only guest view.
 *
 * The backend sends `null` for every private value (dollar sizes, share
 * counts, account identity) when the caller is not the owner. `null` means
 * hidden; `0` is a real zero. Never turn one into the other.
 */

/** True when a value is hidden (null) or missing (undefined). */
export function isHidden(v: unknown): v is null | undefined {
  return v === null || v === undefined;
}

/** A percentage with two decimals, or `fallback` when hidden or not finite. */
export function pctOr(v: number | null | undefined, fallback = "—"): string {
  if (isHidden(v) || !Number.isFinite(v)) return fallback;
  const r = Number(v.toFixed(2));
  return `${(r === 0 ? 0 : r).toFixed(2)}%`; // never "-0.00%"
}

/** Direction of a percentage change, from the value rounded to two decimals. Hidden is flat. Never derive it from dollars. */
export function signOf(pct: number | null | undefined): "up" | "down" | "flat" {
  if (isHidden(pct) || !Number.isFinite(pct)) return "flat";
  const r = Number(pct.toFixed(2)); // the sign of what pctOr prints, so -0.001 ("0.00%") is flat
  if (r === 0) return "flat";
  return r > 0 ? "up" : "down";
}

/**
 * Query for GET /portfolio. `recon` and `account_id` reveal balances and
 * per-account weights, so only the owner's are copied. Only exact lowercase
 * names are read; a repeated parameter uses its first value.
 */
export function portfolioBackendQuery(
  searchParams: URLSearchParams,
  isOwner: boolean
): URLSearchParams {
  const out = new URLSearchParams();
  if (isOwner && searchParams.get("recon") === "1") out.set("recon", "1");
  const assetClass = searchParams.get("asset_class");
  if (assetClass) out.set("asset_class", assetClass);
  const accountId = searchParams.get("account_id");
  if (isOwner && accountId) out.set("account_id", accountId);
  return out;
}

/**
 * JSON body for POST /stocks/{t}/chat, or null when `message` isn't a string.
 * `context` is appended to the model prompt verbatim, so only the owner's is
 * forwarded. Nothing else in the client body is copied.
 */
export function chatBackendBody(
  body: unknown,
  isOwner: boolean
): { message: string; context?: string } | null {
  if (!body || typeof body !== "object") return null;
  const { message, context } = body as Record<string, unknown>;
  if (typeof message !== "string") return null;
  const out: { message: string; context?: string } = { message };
  if (isOwner && typeof context === "string") out.context = context;
  return out;
}

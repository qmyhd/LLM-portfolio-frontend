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
  return `${v.toFixed(2)}%`;
}

/** Direction of a percentage change. Hidden is flat. Never derive it from dollars. */
export function signOf(pct: number | null | undefined): "up" | "down" | "flat" {
  if (isHidden(pct) || !Number.isFinite(pct) || pct === 0) return "flat";
  return pct > 0 ? "up" : "down";
}

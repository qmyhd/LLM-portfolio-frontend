/**
 * The message for a failed save. BFF routes pass the backend's `detail` through as
 * `error`; a FastAPI 422 makes that an array of objects, which must never be rendered.
 */
export function saveErrorText(body: unknown, fallback: string): string {
  const error = body && typeof body === "object" ? (body as { error?: unknown }).error : undefined;
  if (typeof error === "string") return error || fallback;
  if (error != null) return "Couldn't save: check the values";
  return fallback;
}

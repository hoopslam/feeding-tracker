/** `getSession` refreshes inside this window. A failed refresh is not a sign-out while the error is retryable. */
export const SESSION_REFRESH_MARGIN_MS = 90_000;

export function accessTokenExpiresSoon(expiresAtSeconds: number | undefined, nowMs: number): boolean {
  if (!expiresAtSeconds || !Number.isFinite(expiresAtSeconds)) return false;
  return expiresAtSeconds * 1000 - nowMs < SESSION_REFRESH_MARGIN_MS;
}

export function isRetryableAuthError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const row = error as { name?: unknown; status?: unknown; message?: unknown };
  const name = typeof row.name === "string" ? row.name : "";
  const status = typeof row.status === "number" ? row.status : 0;
  const message = typeof row.message === "string" ? row.message.toLowerCase() : "";
  if (name === "AuthRetryableFetchError") return true;
  if (status === 0 || status >= 500 || status === 408 || status === 429) return true;
  return message.includes("network") || message.includes("fetch") || message.includes("timeout");
}

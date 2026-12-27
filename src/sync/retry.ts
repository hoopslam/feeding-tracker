/** 1s, 2s, 4s, 8s, 16s, then 32s. */
export function retryDelayMs(failures: number): number {
  const step = Math.min(Math.max(Math.floor(failures), 1), 6);
  return 1000 * 2 ** (step - 1);
}

/** Steady retry after the fast steps, so a failed sync is not abandoned while the app stays open. */
export const OUTBOX_WATCH_MS = 60_000;

/** Six quick retries, then once a minute. Reconnecting, returning to the app, or an edit starts over. */
export function retryAfterFailureMs(failures: number): number {
  return failures <= 6 ? retryDelayMs(failures) : OUTBOX_WATCH_MS;
}

/** After a sync that left refused rows: the soonest of their retries, and no later than the steady retry. */
export function deferredFlushDelayMs(nowMs: number, nextAttemptAts: readonly string[]): number {
  return Math.min(OUTBOX_WATCH_MS, ...nextAttemptAts.map((at) => Math.max(0, Date.parse(at) - nowMs)));
}

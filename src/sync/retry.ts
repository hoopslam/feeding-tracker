/** 1s, 2s, 4s, 8s, 16s, then 32s. */
export function retryDelayMs(failures: number): number {
  const step = Math.min(Math.max(Math.floor(failures), 1), 6);
  return 1000 * 2 ** (step - 1);
}

export const MAX_SYNC_RETRIES = 6;

/** Steady retry after the fast ladder, so a failed cycle is not abandoned while the app stays open. */
export const OUTBOX_WATCH_MS = 60_000;

export type RetryPlan = { kind: "backoff" | "watch"; delayMs: number };

/**
 * Failures 1 through 6 use the fast ladder, including the 32s step.
 * Later failures wait `OUTBOX_WATCH_MS` and try again.
 * Reconnect, foreground, and the next local write set the counter back to 0.
 */
export function planRetry(failures: number): RetryPlan {
  if (failures <= MAX_SYNC_RETRIES) return { kind: "backoff", delayMs: retryDelayMs(failures) };
  return { kind: "watch", delayMs: OUTBOX_WATCH_MS };
}

/** When a successful cycle left postponed ops, wait until the soonest retry, and no longer than the watch. */
export function deferredFlushDelayMs(nowMs: number, nextAttemptAts: readonly (string | null)[]): number {
  let delay = OUTBOX_WATCH_MS;
  for (const at of nextAttemptAts) {
    if (!at) {
      delay = Math.min(delay, 0);
      continue;
    }
    const parsed = Date.parse(at);
    if (!Number.isFinite(parsed)) continue;
    delay = Math.min(delay, Math.max(0, parsed - nowMs));
  }
  return delay;
}

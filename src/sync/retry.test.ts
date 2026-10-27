import { describe, expect, it } from "vitest";

import { MAX_SYNC_RETRIES, OUTBOX_WATCH_MS, planRetry, retryDelayMs } from "@/sync/retry";

describe("retryDelayMs", () => {
  it("backs off and then holds", () => {
    expect(retryDelayMs(1)).toBe(1000);
    expect(retryDelayMs(2)).toBe(2000);
    expect(retryDelayMs(3)).toBe(4000);
    expect(retryDelayMs(6)).toBe(32_000);
    expect(retryDelayMs(9)).toBe(32_000);
  });

  it("watches after the fast ladder instead of stopping", () => {
    expect(planRetry(1)).toEqual({ kind: "backoff", delayMs: 1000 });
    expect(planRetry(MAX_SYNC_RETRIES)).toEqual({ kind: "backoff", delayMs: 32_000 });
    expect(planRetry(MAX_SYNC_RETRIES + 1)).toEqual({ kind: "watch", delayMs: OUTBOX_WATCH_MS });
  });

  it("starts the ladder again after reconnect, foreground, or the next write", () => {
    let failures: number = MAX_SYNC_RETRIES + 1;
    expect(planRetry(failures).kind).toBe("watch");
    failures = 0;
    failures += 1;
    expect(planRetry(failures)).toEqual({ kind: "backoff", delayMs: 1000 });
  });
});

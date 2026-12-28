import { describe, expect, it } from "vitest";

import { deferredFlushDelayMs, OUTBOX_WATCH_MS, retryAfterFailureMs } from "@/sync/retry";

describe("retry delays", () => {
  it("doubles for six failures, then retries once a minute", () => {
    const delays = [1, 2, 3, 4, 5, 6, 7, 50].map(retryAfterFailureMs);
    expect(delays).toEqual([1000, 2000, 4000, 8000, 16_000, 32_000, OUTBOX_WATCH_MS, OUTBOX_WATCH_MS]);
  });

  it("wakes for the soonest refused row, and within a minute", () => {
    const now = Date.parse("2026-11-01T00:00:00.000Z");
    expect(deferredFlushDelayMs(now, ["2026-11-01T00:00:30.000Z", "2026-11-01T00:00:08.000Z"])).toBe(8000);
    expect(deferredFlushDelayMs(now, ["2026-11-01T01:00:00.000Z"])).toBe(OUTBOX_WATCH_MS);
    expect(deferredFlushDelayMs(now, ["2026-10-31T00:00:00.000Z"])).toBe(0);
  });
});

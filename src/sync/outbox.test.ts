import { describe, expect, it } from "vitest";

import { coalesceOutbox, failureDisposition, partitionOutbox, postponeOutbox } from "@/sync/outbox";

describe("outbox replay", () => {
  it("keeps one op per row and resets backoff when the row is edited again", () => {
    const once = coalesceOutbox([], { entity: "feed", entityId: "f1" });
    const postponed = postponeOutbox(once[0], "2026-10-28T00:00:00.000Z");
    const twice = coalesceOutbox([postponed], { entity: "feed", entityId: "f1" });
    expect(twice).toEqual([{ entity: "feed", entityId: "f1", attempts: 0, nextAttemptAt: null }]);
  });

  it("skips a poison op and still flushes the rest", () => {
    const now = "2026-10-28T00:00:00.000Z";
    const items = [
      { entity: "feed" as const, entityId: "bad", attempts: 0, nextAttemptAt: null },
      { entity: "feed" as const, entityId: "good", attempts: 0, nextAttemptAt: null },
    ];
    expect(failureDisposition({ code: "23514", message: "check constraint", status: 400 })).toBe("skip-op");
    expect(failureDisposition({ message: "Network request failed", status: 0 })).toBe("pause-queue");
    const postponed = postponeOutbox(items[0], now);
    const queued = [postponed, items[1]];
    const { due, deferred } = partitionOutbox(queued, now);
    expect(deferred.map((item) => item.entityId)).toEqual(["bad"]);
    expect(due.map((item) => item.entityId)).toEqual(["good"]);
  });
});
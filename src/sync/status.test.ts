import { describe, expect, it } from "vitest";

import { syncStatusCopy } from "@/sync/status";

const now = Date.parse("2026-10-25T10:00:00.000Z");

describe("syncStatusCopy", () => {
  it("uses the short offline and just-now lines", () => {
    expect(syncStatusCopy("offline", null, now).key).toBe("offlineWillSync");
    expect(syncStatusCopy("idle", "2026-10-25T09:59:30.000Z", now).key).toBe("syncedJustNow");
    expect(syncStatusCopy("idle", "2026-10-25T09:50:00.000Z", now)).toEqual({
      key: "syncedMinutes",
      minutes: 10,
    });
  });
});

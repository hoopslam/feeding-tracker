import { describe, expect, it } from "vitest";

import {
  clearOutboxItem,
  decideMerge,
  enqueueOutbox,
  nextCursor,
  planPull,
  pushDisposition,
  rowsForUpload,
  type Stamp,
} from "@/sync/merge";

describe("last-write-wins merge", () => {
  const remote: Stamp = { id: "a", updatedAt: "2026-10-25T03:00:00.000Z", deletedAt: null };

  it("inserts a row the phone does not have", () => {
    expect(decideMerge(null, remote)).toBe("insert");
  });

  it("applies a newer remote row, including a soft delete", () => {
    const deleted = { id: "a", updatedAt: "2026-10-25T04:00:00.000Z", deletedAt: "2026-10-25T04:00:00.000Z" };
    expect(decideMerge(remote, deleted)).toBe("apply-remote");
    const plan = planPull([remote], [deleted]);
    expect(plan).toEqual([{ decision: "apply-remote", row: deleted }]);
  });

  it("keeps a newer local row and asks for another push", () => {
    const local = { id: "a", updatedAt: "2026-10-25T05:00:00.000Z", deletedAt: null };
    expect(decideMerge(local, remote)).toBe("keep-local");
    expect(planPull([local], [remote])).toEqual([{ decision: "keep-local", id: "a" }]);
  });

  it("leaves equal timestamps alone", () => {
    expect(decideMerge(remote, { ...remote })).toBe("same");
  });

  it("moves the cursor to the newest remote timestamp", () => {
    expect(
      nextCursor("2026-10-25T00:00:00.000Z", [
        remote,
        { id: "b", updatedAt: "2026-10-25T06:00:00.000Z" },
      ]),
    ).toBe("2026-10-25T06:00:00.000Z");
  });
});

describe("outbox", () => {
  it("dedupes a row and drops it after a clean push", () => {
    const once = enqueueOutbox([], { entity: "feed", entityId: "f1" });
    const twice = enqueueOutbox(once, { entity: "feed", entityId: "f1" });
    expect(twice).toEqual([{ entity: "feed", entityId: "f1" }]);
    expect(clearOutboxItem(twice, { entity: "feed", entityId: "f1" })).toEqual([]);
  });

  it("retries when the phone row changed while the push was in flight", () => {
    expect(pushDisposition({ sentUpdatedAt: "T1", localUpdatedAt: "T1" })).toBe("clear");
    expect(pushDisposition({ sentUpdatedAt: "T1", localUpdatedAt: "T2" })).toBe("retry");
  });

  it("uploads soft-deleted rows with the rest of the log", () => {
    const rows = rowsForUpload([
      { id: "live", deletedAt: null },
      { id: "gone", deletedAt: "2026-10-25T01:00:00.000Z" },
    ]);
    expect(rows.map((row) => row.id)).toEqual(["live", "gone"]);
  });
});

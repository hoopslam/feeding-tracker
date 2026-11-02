import { describe, expect, it } from "vitest";

import {
  advanceWrite,
  clearOutboxItem,
  decideMerge,
  enqueueOutbox,
  initialUpload,
  nextCursor,
  planPull,
  pullSince,
  pushDisposition,
  rowInPull,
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

  it("keeps a pending offline edit when the remote row is newer", () => {
    const local = { id: "a", updatedAt: "2026-10-25T01:00:00.000Z", deletedAt: null };
    const newerRemote = { id: "a", updatedAt: "2026-10-25T09:00:00.000Z", deletedAt: null };
    expect(decideMerge(local, newerRemote)).toBe("apply-remote");
    expect(planPull([local], [newerRemote], new Set(["a"]))).toEqual([{ decision: "keep-local", id: "a" }]);
  });

  it("pages equal timestamps with an id tiebreak and overlaps that timestamp next time", () => {
    const at = "2026-10-25T06:00:00.000Z";
    const rows = ["a", "b", "c", "d"].map((id) => ({ id, updatedAt: at }));
    const pulled = pullSince(rows, { updatedAt: "1970-01-01T00:00:00.000Z", id: "" }, 2);
    expect(pulled.rows.map((row) => row.id)).toEqual(["a", "b", "c", "d"]);
    expect(pulled.cursor).toEqual({ updatedAt: at, id: "" });
    expect(rowInPull({ id: "b", updatedAt: at }, { updatedAt: at, id: "b" })).toBe(false);
    expect(rowInPull({ id: "c", updatedAt: at }, { updatedAt: at, id: "b" })).toBe(true);
    const again = pullSince(rows, pulled.cursor, 2);
    expect(again.rows.map((row) => row.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("uploads the first phone and adopts a household that already has a baby", () => {
    expect(initialUpload({ joinedExisting: false, householdChanged: true, remoteBabies: 0, hasLocalBaby: true })).toBe(
      "upload",
    );
    expect(initialUpload({ joinedExisting: true, householdChanged: true, remoteBabies: 2, hasLocalBaby: true })).toBe(
      "adopt-remote",
    );
    expect(initialUpload({ joinedExisting: true, householdChanged: false, remoteBabies: 2, hasLocalBaby: true })).toBe(
      "keep",
    );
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

  it("replays an insert as an update when the row already exists", () => {
    expect(advanceWrite("prefer-update", "updated")).toBe("done");
    expect(advanceWrite("insert", "unique")).toBe("conflict-update");
    expect(advanceWrite("conflict-update", "updated")).toBe("done");
    expect(advanceWrite("conflict-update", "missed")).toBe("fail");
  });

  it("uploads soft-deleted rows with the rest of the log", () => {
    const rows = rowsForUpload([
      { id: "live", deletedAt: null },
      { id: "gone", deletedAt: "2026-10-25T01:00:00.000Z" },
    ]);
    expect(rows.map((row) => row.id)).toEqual(["live", "gone"]);
  });
});

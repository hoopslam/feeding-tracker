import { describe, expect, it } from "vitest";

import { closeOlderTimers } from "@/data/timers";
import type { Feed, Sleep } from "@/domain/types";

const at = (minute: number) => new Date(Date.UTC(2026, 11, 1, 8, minute)).toISOString();
const NOW = at(300);
const shared = { householdId: "h", babyId: "b", note: null, createdAt: at(0), updatedAt: at(0), deletedAt: null };
const sleep = (id: string, start: number): Sleep => ({ ...shared, id, startedAt: at(start), endedAt: null });
const feed = (id: string, start: number, change: Partial<Feed> = {}): Feed => ({
  ...shared,
  id,
  kind: "breast",
  startedAt: at(start),
  endedAt: null,
  segments: [{ side: "left", startedAt: at(start), endedAt: null }],
  bottleMl: null,
  bottleContents: null,
  ...change,
});

describe("closeOlderTimers", () => {
  it("counts tummy time as a timer like the others", () => {
    const writes = closeOlderTimers([feed("f", 10)], [], [sleep("t", 0), sleep("u", 20)], NOW);
    expect(writes.map(({ kind, row }) => [kind, row.id, row.endedAt])).toEqual([
      ["tummy", "t", at(10)],
      ["feed", "f", at(20)],
    ]);
  });

  it("leaves a single timer and finished rows alone", () => {
    expect(closeOlderTimers([], [sleep("a", 5)], [], NOW)).toEqual([]);
    expect(closeOlderTimers([feed("f", 0, { endedAt: at(3) })], [{ ...sleep("a", 5), deletedAt: at(6) }, sleep("b", 7)], [], NOW)).toEqual([]);
  });

  it("ends each older timer when the next one started, whatever its kind", () => {
    const writes = closeOlderTimers([feed("f", 10), feed("bottle", 20, { kind: "bottle", segments: [] })], [sleep("s", 30), sleep("t", 0)], [], NOW);
    expect(writes.map(({ row }) => [row.id, row.endedAt])).toEqual([
      ["t", at(10)],
      ["f", at(20)],
      ["bottle", at(30)],
    ]);
  });

  it("does not depend on the order rows were read in", () => {
    const sleeps = [sleep("b", 5), sleep("a", 5), sleep("c", 9)];
    expect(closeOlderTimers([], sleeps, [], NOW)).toEqual(closeOlderTimers([], [...sleeps].reverse(), [], NOW));
  });

  it("cuts a breastfeed's segments at its new end", () => {
    const segments: Feed["segments"] = [
      { side: "left", startedAt: at(0), endedAt: at(15) },
      { side: "right", startedAt: at(15), endedAt: null },
    ];
    const [write] = closeOlderTimers([feed("f", 0, { segments })], [sleep("s", 10)], [], NOW);
    expect(write!.row).toMatchObject({ endedAt: at(10), segments: [{ side: "left", endedAt: at(10) }] });
  });

  it("ends a paused breastfeed at its last segment", () => {
    const segments: Feed["segments"] = [{ side: "left", startedAt: at(0), endedAt: at(4) }];
    const [write] = closeOlderTimers([feed("f", 0, { segments })], [sleep("s", 10)], [], NOW);
    expect(write!.row.endedAt).toBe(at(4));
  });
});

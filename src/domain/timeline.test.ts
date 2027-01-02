import { describe, expect, it } from "vitest";

import { createDiaper } from "@/domain/diapers";
import { startBreastFeed, stopFeed } from "@/domain/feeds";
import { startSleep } from "@/domain/sleep";
import { finishedTummy } from "@/domain/tummy";
import { buildTimeline, sinceLast } from "@/domain/timeline";

const at = (day: number, hour: number) => new Date(2026, 10, day, hour).toISOString();
const ids = (id: string, nowIso: string) => ({ id, householdId: "house", babyId: "baby", nowIso });

const log = {
  feeds: [
    stopFeed(startBreastFeed({ ...ids("feed-1", at(9, 22)), side: "left" }), at(9, 23)),
    startBreastFeed({ ...ids("feed-2", at(10, 8)), side: "right" }),
  ],
  diapers: [createDiaper({ ...ids("diaper-1", at(10, 7)), kind: "pee" })],
  sleeps: [{ ...startSleep(ids("sleep-1", at(9, 23))), endedAt: at(10, 6) }],
  tummies: [finishedTummy(ids("tummy-1", at(10, 7)), 5)],
};

describe("timeline", () => {
  it("lists the newest first and marks where a day begins", () => {
    const rows = buildTimeline(log, "feed");
    expect(rows.map((row) => row.id)).toEqual(["feed-2", "feed-1"]);
    expect(rows.map((row) => row.opensDay)).toEqual([true, true]);
  });

  it("counts from the end of tummy time, for a day", () => {
    const [row] = buildTimeline(log, "tummy");
    expect(row && sinceLast(row.item, Date.parse(at(10, 9)))).toEqual({ ms: 2 * 3_600_000, stale: false });
    expect(row && sinceLast(row.item, Date.parse(at(11, 8)))?.stale).toBe(true);
  });

  it("lists one kind with start-to-start gaps", () => {
    const rows = buildTimeline(log, "feed");
    expect(rows.map((row) => row.gapMs)).toEqual([null, 10 * 3_600_000]);
  });

  it("counts from the start of a feed, from a change, and from waking up", () => {
    const now = Date.parse(at(10, 9));
    const since = (filter: "feed" | "diaper" | "sleep", source = log) => {
      const [row] = buildTimeline(source, filter);
      return row ? sinceLast(row.item, now) : undefined;
    };
    const finished = { ...log, feeds: log.feeds.slice(0, 1) };
    expect(since("feed", finished)).toEqual({ ms: 11 * 3_600_000, stale: false });
    expect(since("diaper")).toEqual({ ms: 2 * 3_600_000, stale: false });
    expect(since("sleep")).toEqual({ ms: 3 * 3_600_000, stale: false });
    // feed-2 is still running.
    expect(since("feed")).toBeNull();
  });

  it("calls an old change or sleep stale, but never a feed", () => {
    const now = Date.parse(at(11, 9));
    const stale = (["feed", "diaper", "sleep"] as const).map((filter) => {
      const [row] = buildTimeline({ ...log, feeds: log.feeds.slice(0, 1) }, filter);
      return row ? sinceLast(row.item, now)?.stale : undefined;
    });
    expect(stale).toEqual([false, true, true]);
  });
});

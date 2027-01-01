import { describe, expect, it } from "vitest";

import { createDiaper } from "@/domain/diapers";
import {
  applyDiaperDraft,
  applyFeedDraft,
  applyRunningFeedDraft,
  applyRunningSleepDraft,
  applySleepDraft,
  diaperDraft,
  feedDraft,
  parseBottleMl,
  pastFeedDraft,
  sleepDraft,
} from "@/domain/entryDraft";
import { pauseFeed, resumeFeed, startBottleFeed, startBreastFeed, stopFeed } from "@/domain/feeds";
import { startSleep } from "@/domain/sleep";

const at = (hour: number, minute: number, second = 0) => new Date(2026, 10, 10, hour, minute, second).toISOString();
const ids = { id: "row", householdId: "house", babyId: "baby" };
const NOW = at(12, 0);

function pausedBreastfeed() {
  let feed = startBreastFeed({ ...ids, side: "left", nowIso: at(9, 0, 17) });
  feed = pauseFeed(feed, at(9, 10, 40));
  feed = resumeFeed(feed, "right", at(9, 20, 5));
  return stopFeed(feed, at(9, 30, 30));
}

describe("editing a breastfeed", () => {
  it("keeps every segment and pause when only the note changes", () => {
    const feed = pausedBreastfeed();
    const { row } = applyFeedDraft(feed, { ...feedDraft(feed), note: " fussy " }, NOW);
    expect(row).toEqual({ ...feed, note: "fussy", updatedAt: NOW });
  });

  it("moves the whole feed, pauses included, when only the start changes", () => {
    const feed = pausedBreastfeed();
    const { row } = applyFeedDraft(feed, { ...feedDraft(feed), start: { date: "2026-11-10", time: "08:00" } }, NOW);
    expect(row?.startedAt).toBe(at(8, 0));
    expect(row?.segments[0]?.startedAt).toBe(at(8, 0));
    const pause = Date.parse(row?.segments[1]?.startedAt ?? "") - Date.parse(row?.segments[0]?.endedAt ?? "");
    expect(pause).toBe(Date.parse(at(9, 20, 5)) - Date.parse(at(9, 10, 40)));
  });

  it("rebuilds the segments when the minutes change", () => {
    const feed = pausedBreastfeed();
    const { row } = applyFeedDraft(feed, { ...feedDraft(feed), leftMin: "5", rightMin: "" }, NOW);
    expect(row?.segments).toHaveLength(1);
    expect(Date.parse(row?.endedAt ?? "") - Date.parse(feed.startedAt)).toBe(5 * 60_000);
  });

  it("does not block a note when the other phone's clock ran ahead", () => {
    const feed = pausedBreastfeed();
    const { row } = applyFeedDraft(feed, { ...feedDraft(feed), note: "x" }, at(9, 25));
    expect(row?.endedAt).toBe(feed.endedAt);
  });
});

describe("adding a past feed", () => {
  const blank = startBreastFeed({ ...ids, side: "left", nowIso: NOW });
  const draft = { ...pastFeedDraft([], NOW), start: { date: "2026-11-10", time: "11:50" } };

  it("cannot end in the future", () => {
    expect(applyFeedDraft(blank, { ...draft, leftMin: "30" }, NOW, true).error).toBe("endsInFuture");
    expect(applyFeedDraft(blank, { ...draft, leftMin: "10" }, NOW, true).row?.endedAt).toBe(NOW);
  });

  it("needs minutes on a side, within 240", () => {
    expect(applyFeedDraft(blank, draft, NOW, true).error).toBe("invalidDuration");
    expect(applyFeedDraft(blank, { ...draft, leftMin: "241" }, NOW, true).error).toBe("invalidDuration");
    expect(applyFeedDraft(blank, { ...draft, leftMin: "abc" }, NOW, true).error).toBe("invalidDuration");
  });

  it("checks a bottle's amount and end", () => {
    const bottle = { ...draft, kind: "bottle" as const };
    expect(applyFeedDraft(blank, bottle, NOW, true).row).toMatchObject({ kind: "bottle", bottleMl: 90, segments: [] });
    expect(applyFeedDraft(blank, { ...bottle, ml: "0" }, NOW, true).error).toBe("invalidMl");
    expect(applyFeedDraft(blank, { ...bottle, end: { date: "2026-11-10", time: "11:40" } }, NOW, true).error).toBe("endBeforeStart");
    expect(applyFeedDraft(blank, { ...bottle, start: { date: "2026-11-10", time: "13:00" } }, NOW, true).error).toBe("futureDate");
  });
});

describe("editing a bottle", () => {
  it("keeps the stored seconds, and an unrecorded length stays unrecorded", () => {
    const start = at(9, 0, 17);
    const bottle = startBottleFeed({ ...ids, nowIso: start, ml: 90, contents: "formula" });
    const timed = { ...bottle, endedAt: at(9, 0, 50) };
    expect(applyFeedDraft(timed, { ...feedDraft(timed), ml: "120" }, NOW).row).toMatchObject({
      startedAt: start,
      endedAt: timed.endedAt,
      bottleMl: 120,
    });
    const point = { ...bottle, endedAt: start };
    expect(applyFeedDraft(point, { ...feedDraft(point), ml: "80" }, NOW).row).toMatchObject({ startedAt: start, endedAt: start });
  });

  it("accepts whole amounts from 1 to 500", () => {
    expect(["1", "500", "119.6"].map(parseBottleMl)).toEqual([1, 500, 120]);
    expect(["", " ", "0", "501", "9o"].map(parseBottleMl)).toEqual([null, null, null, null, null]);
  });
});

describe("editing sleep and changes", () => {
  const sleep = { ...startSleep({ ...ids, nowIso: at(9, 0, 17) }), endedAt: at(9, 0, 50) };

  it("orders sleep times and keeps them out of the future", () => {
    const draft = sleepDraft(sleep);
    expect(applySleepDraft(sleep, { ...draft, end: { date: "2026-11-10", time: "08:00" } }, NOW).error).toBe("endBeforeStart");
    expect(applySleepDraft(sleep, { ...draft, end: { date: "2026-11-10", time: "12:30" } }, NOW).error).toBe("endsInFuture");
    expect(applySleepDraft(sleep, { ...draft, start: { date: "2026-11-09", time: "23:30" } }, NOW).row).toMatchObject({
      startedAt: new Date(2026, 10, 9, 23, 30).toISOString(),
      endedAt: sleep.endedAt,
    });
  });

  it("drops the stool color from a wet change", () => {
    const diaper = { ...createDiaper({ ...ids, nowIso: at(9, 0), kind: "poop" }), poopColor: "yellow" as const };
    expect(applyDiaperDraft(diaper, { ...diaperDraft(diaper), kind: "pee" }, NOW).row?.poopColor).toBeNull();
    expect(applyDiaperDraft(diaper, diaperDraft(diaper), NOW).row?.poopColor).toBe("yellow");
  });
});

describe("editing while the timer runs", () => {
  const bottle = startBottleFeed({ ...ids, nowIso: at(11, 30, 12), ml: 90, contents: "formula" });

  it("changes a bottle and leaves it running, with the seconds of an untouched start", () => {
    const { row } = applyRunningFeedDraft(bottle, { ...feedDraft(bottle), ml: "120", contents: "breast_milk", note: "slow" }, NOW);
    expect(row).toMatchObject({ startedAt: at(11, 30, 12), endedAt: null, bottleMl: 120, bottleContents: "breast_milk", note: "slow" });
    expect(applyRunningFeedDraft(bottle, { ...feedDraft(bottle), ml: "" }, NOW).error).toBe("invalidMl");
  });

  it("moves the start of a breastfeed with its first side, but not past a pause", () => {
    const feed = startBreastFeed({ ...ids, side: "left", nowIso: at(11, 30) });
    const from = (row: typeof feed, time: string) =>
      applyRunningFeedDraft(row, { ...feedDraft(row), start: { date: "2026-11-10", time } }, NOW);
    expect(from(feed, "11:10").row).toMatchObject({ startedAt: at(11, 10), endedAt: null, segments: [{ startedAt: at(11, 10) }] });
    expect(from(pauseFeed(feed, at(11, 40)), "11:50").error).toBe("invalidStart");
  });

  it("moves the start of a sleep", () => {
    const sleep = startSleep({ ...ids, nowIso: at(11, 0) });
    const { row } = applyRunningSleepDraft(sleep, { ...sleepDraft(sleep), start: { date: "2026-11-10", time: "10:45" } }, NOW);
    expect(row).toMatchObject({ startedAt: at(10, 45), endedAt: null });
  });
});

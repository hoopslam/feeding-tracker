import { describe, expect, it } from "vitest";

import { createDiaper } from "@/domain/diapers";
import { startBottleFeed, startBreastFeed, stopFeed } from "@/domain/feeds";
import { startSleep } from "@/domain/sleep";
import { feedStarts, todayTotals, tummyDays, weekStats } from "@/domain/stats";
import type { BottleContents, Diaper, DiaperKind, Feed, Side, Sleep, TummyTime } from "@/domain/types";

const HOUR = 3_600_000;
const MINUTE = 60_000;
/** Local time in November 2026, so nothing depends on the machine's time zone. */
const at = (day: number, hour: number, minute = 0) => new Date(2026, 10, day, hour, minute).toISOString();
const date = (day: number) => `2026-11-${String(day).padStart(2, "0")}`;

let ids = 0;
const seed = (nowIso: string) => ({ id: `id-${(ids += 1)}`, householdId: "house", babyId: "baby", nowIso });
const breast = (side: Side, from: string, to: string): Feed => stopFeed(startBreastFeed({ ...seed(from), side }), to);
const bottle = (from: string, ml: number, contents: BottleContents = "formula"): Feed => ({
  ...startBottleFeed({ ...seed(from), ml, contents }),
  endedAt: from,
});
const change = (when: string, kind: DiaperKind = "pee"): Diaper => createDiaper({ ...seed(when), kind });
const sleep = (from: string, to: string | null): Sleep => ({ ...startSleep(seed(from)), endedAt: to });

/** The week of the 10th to the 16th, seen from the morning of the 17th. */
const week = (log: { feeds?: Feed[]; diapers?: Diaper[]; sleeps?: Sleep[]; tummies?: TummyTime[] }) =>
  weekStats({ feeds: [], diapers: [], sleeps: [], tummies: [], ...log }, date(10), date(16), Date.parse(at(17, 9)));

/** A day slept from midnight to 08:00 and 14:00 to 16:00: ten hours, and awake for six and eight. */
const fullDay = (day: number) => [sleep(at(day, 0), at(day, 8)), sleep(at(day, 14), at(day, 16))];

describe("feeds", () => {
  it("counts left then right as one feed, with no gap between them", () => {
    const feeds = [
      breast("left", at(10, 8), at(10, 8, 10)),
      breast("right", at(10, 8, 11), at(10, 8, 20)),
      breast("left", at(10, 11), at(10, 11, 10)),
    ];
    expect(week({ feeds })).toMatchObject({ feedsPerDay: 2, feedGapMs: 3 * HOUR });
  });

  it("joins breast records up to 15 minutes apart, and never a bottle", () => {
    const first = breast("left", at(10, 8), at(10, 8, 10));
    expect(feedStarts([first, breast("right", at(10, 8, 25), at(10, 8, 30))])).toHaveLength(1);
    expect(feedStarts([first, breast("right", at(10, 8, 26), at(10, 8, 30))])).toHaveLength(2);
    expect(feedStarts([first, bottle(at(10, 8, 12), 60)])).toHaveLength(2);
    expect(feedStarts([first, bottle(at(10, 8, 12), 60), breast("right", at(10, 8, 14), at(10, 8, 20))])).toHaveLength(3);
  });

  it("keeps a feed that crosses midnight on the day it began", () => {
    const feeds = [breast("left", at(9, 23, 50), at(10, 0, 1)), breast("right", at(10, 0, 2), at(10, 0, 9))];
    expect(week({ feeds }).feedsPerDay).toBeNull();
  });

  it("leaves out gaps over 12 hours", () => {
    const feeds = [bottle(at(10, 6), 90), bottle(at(10, 18), 90), bottle(at(11, 6, 1), 90)];
    expect(week({ feeds }).feedGapMs).toBe(12 * HOUR);
  });

  it("finds the longest gap that begins at night", () => {
    const night = (...feeds: Feed[]) => week({ feeds }).nightStretchMs;
    expect(night(bottle(at(10, 18, 59), 90), bottle(at(11, 1), 90))).toBeNull();
    expect(night(bottle(at(10, 19), 90), bottle(at(11, 1), 90), bottle(at(11, 6, 59), 90), bottle(at(11, 9), 90))).toBe(6 * HOUR);
    expect(night(bottle(at(10, 7), 90), bottle(at(10, 15), 90))).toBeNull();
    expect(night(bottle(at(10, 19), 90), bottle(at(11, 7, 1), 90))).toBeNull();
    // Last night counts, although it ended today.
    expect(night(bottle(at(16, 22), 90), bottle(at(17, 5), 90))).toBe(7 * HOUR);
  });

  it("adds up nursing minutes and each side's part", () => {
    const feeds = [breast("left", at(10, 8), at(10, 8, 30)), breast("right", at(12, 8), at(12, 8, 10))];
    expect(week({ feeds })).toMatchObject({ breastMsPerDay: 20 * MINUTE, leftShare: 0.75 });
  });

  it("splits bottle ml into formula and breast milk", () => {
    const feeds = [bottle(at(10, 8), 60), bottle(at(10, 12), 180, "breast_milk"), bottle(at(12, 8), 80, "formula")];
    expect(week({ feeds }).bottleMlPerDay).toBe(160);
    expect(week({ feeds }).formulaShare).toBeCloseTo(140 / 320);
  });
});

it("averages changes over logged days and leaves out gaps over 12 hours", () => {
  const diapers = [change(at(10, 6)), change(at(10, 18)), change(at(11, 6, 1)), change(at(17, 1))];
  expect(week({ diapers })).toMatchObject({ changesPerDay: 1.5, changeGapMs: 12 * HOUR });
});

describe("sleep", () => {
  it("needs three complete days before it averages sleep or awake time", () => {
    // The nights before and after are logged, so only the number of days differs.
    const days = (...list: number[]) => week({ sleeps: list.flatMap(fullDay) });
    expect(days(9, 10, 11, 12, 13)).toMatchObject({ sleepMsPerDay: 10 * HOUR, awakeMsPerDay: 14 * HOUR });
    expect(days(9, 10, 11)).toMatchObject({ sleepMsPerDay: null, awakeMsPerDay: null });
  });

  it("does not take one nap on an unlogged day for that day's whole sleep", () => {
    const sleeps = [9, 10, 11, 12].flatMap(fullDay).concat(sleep(at(14, 13), at(14, 13, 30)));
    // The 12th is followed by a day and a half of nothing, so it is not complete either.
    expect(week({ sleeps }).sleepMsPerDay).toBeNull();
    expect(week({ sleeps: [...sleeps, ...fullDay(13)] }).sleepMsPerDay).toBe(10 * HOUR);
  });

  it("does not count the day logging began", () => {
    const sleeps = [10, 11, 12].flatMap(fullDay).concat(fullDay(13).slice(0, 1));
    sleeps.shift();
    expect(week({ sleeps }).sleepMsPerDay).toBeNull();
  });

  it("counts awake stretches up to 14 hours", () => {
    const awake = (hour: number, minute = 0) => week({ sleeps: [sleep(at(10, 5), at(10, 6)), sleep(at(10, hour, minute), at(10, 22))] });
    expect(awake(20)).toMatchObject({ awakeGapMs: 14 * HOUR, longestAwakeMs: 14 * HOUR });
    expect(awake(20, 1)).toMatchObject({ awakeGapMs: null, longestAwakeMs: null });
  });

  it("averages awake stretches and keeps the longest", () => {
    expect(week({ sleeps: fullDay(10).concat(fullDay(11)) })).toMatchObject({
      awakeGapMs: (20 / 3) * HOUR,
      longestAwakeMs: 8 * HOUR,
    });
  });

  it("counts one sleep up to 14 hours, so a forgotten timer is no record", () => {
    const longest = (...sleeps: Sleep[]) => week({ sleeps }).longestSleepMs;
    expect(longest(sleep(at(10, 6), at(10, 20)))).toBe(14 * HOUR);
    expect(longest(sleep(at(10, 6), at(10, 20, 1)), sleep(at(12, 1), at(12, 3)))).toBe(2 * HOUR);
    expect(longest(sleep(at(16, 18), null))).toBeNull();
    expect(longest(sleep(at(16, 20), null))).toBe(13 * HOUR);
  });

  it("does not call the days of a forgotten timer complete", () => {
    const forgotten = sleep(at(13, 9), at(14, 9));
    const sleeps = [9, 10, 11, 12].flatMap(fullDay).concat(fullDay(13).slice(0, 1), forgotten, fullDay(15));
    // The 10th, 11th and 12th remain.
    expect(week({ sleeps }).sleepMsPerDay).toBe(10 * HOUR);
    expect(week({ sleeps: sleeps.slice(4) }).sleepMsPerDay).toBeNull();
  });

  it("counts a sleep logged on both phones once", () => {
    const sleeps = [9, 10, 11, 12, 13].flatMap(fullDay);
    expect(week({ sleeps: [...sleeps, sleep(at(11, 1), at(11, 7))] }).sleepMsPerDay).toBe(10 * HOUR);
  });
});

it("has nothing to say about an empty week or one before birth", () => {
  expect(Object.values(week({})).every((value) => value == null)).toBe(true);
  const none = weekStats({ feeds: [], diapers: [], sleeps: fullDay(10), tummies: [] }, date(12), date(9), Date.parse(at(17, 9)));
  expect(Object.values(none).every((value) => value == null)).toBe(true);
});

it("adds up today since midnight", () => {
  const log = {
    feeds: [
      bottle(at(16, 23, 59), 100),
      bottle(at(17, 0), 70),
      breast("left", at(17, 3), at(17, 3, 9)),
      breast("right", at(17, 3, 9), at(17, 3, 20)),
    ],
    diapers: [change(at(16, 22), "both"), change(at(17, 1)), change(at(17, 2))],
    sleeps: [],
    tummies: [],
  };
  expect(todayTotals(log, date(17))).toEqual({ feeds: 2, bottleMl: 70, wet: 2, dirty: 0, lastDirtyAt: at(16, 22) });
  expect(todayTotals({ ...log, diapers: [change(at(17, 4), "poop")] }, date(17))).toMatchObject({ wet: 0, dirty: 1 });
  expect(todayTotals({ feeds: [], diapers: [], sleeps: [], tummies: [] }, date(17)).lastDirtyAt).toBeNull();
});

describe("tummy time", () => {
  it("averages the days that have some, and leaves out a timer that was left running", () => {
    const tummies = [
      sleep(at(10, 9), at(10, 9, 4)),
      sleep(at(10, 15), at(10, 15, 8)),
      sleep(at(12, 9), at(12, 9, 6)),
      sleep(at(13, 9), at(13, 11, 1)),
    ];
    expect(week({ tummies })).toMatchObject({ tummyMsPerDay: 9 * MINUTE, tummiesPerDay: 1.5, tummyLengthMs: 6 * MINUTE });
    expect(week({})).toMatchObject({ tummyMsPerDay: null, tummiesPerDay: null, tummyLengthMs: null });
  });

  it("counts two short ones logged right after each other as two", () => {
    const tummies = [sleep(at(10, 9), at(10, 9, 5)), sleep(at(10, 9, 1), at(10, 9, 6))];
    expect(tummyDays(tummies, Date.parse(at(10, 12)))).toEqual(new Map([[date(10), { ms: 10 * MINUTE, times: 2 }]]));
  });

  it("splits one at midnight and counts a running one up to now", () => {
    const days = tummyDays([sleep(at(10, 23, 50), at(11, 0, 5)), sleep(at(11, 9), null)], Date.parse(at(11, 9, 3)));
    expect([...days]).toEqual([
      [date(10), { ms: 10 * MINUTE, times: 1 }],
      [date(11), { ms: 8 * MINUTE, times: 2 }],
    ]);
  });
});

import { describe, expect, it } from "vitest";

import { createDiaper } from "@/domain/diapers";
import { startBottleFeed, startBreastFeed } from "@/domain/feeds";
import { busiestHours, dayTotals, longestSleep, nextFeed, soFar, todayAndUsual } from "@/domain/insights";
import { startSleep } from "@/domain/sleep";
import type { ActivityLog } from "@/domain/session";
import type { DiaperKind, Feed, Sleep } from "@/domain/types";

const HOUR = 3_600_000;
const BORN = "2026-10-01";
const at = (day: number, hour: number, minute = 0) => new Date(2026, 10, day, hour, minute).toISOString();
let ids = 0;
const seed = (nowIso: string) => ({ id: `id-${(ids += 1)}`, householdId: "house", babyId: "baby", nowIso });
const bottle = (when: string, ml = 100): Feed => ({ ...startBottleFeed({ ...seed(when), ml, contents: "formula" }), endedAt: when });
const sleep = (from: string, to: string): Sleep => ({ ...startSleep(seed(from)), endedAt: to });
const change = (when: string, kind: DiaperKind) => createDiaper({ ...seed(when), kind });
const log = (part: Partial<ActivityLog>): ActivityLog => ({ feeds: [], diapers: [], sleeps: [], tummies: [], ...part });

describe("today against a usual day", () => {
  /** Two bottles before noon and one after, on each of three days. */
  const days = [14, 15, 16].flatMap((day) => [bottle(at(day, 3)), bottle(at(day, 9)), bottle(at(day, 20))]);

  it("compares with the same time of day, not with whole days", () => {
    const { today, usual } = todayAndUsual(log({ feeds: [...days, bottle(at(17, 8), 80)] }), Date.parse(at(17, 12)), BORN);
    expect(today).toMatchObject({ feeds: 1, bottleMl: 80 });
    expect(usual).toMatchObject({ feeds: 2, bottleMl: 200, changes: null, sleepMs: null });
  });

  it("says nothing with fewer than three logged days", () => {
    expect(todayAndUsual(log({ feeds: days.slice(3) }), Date.parse(at(17, 12)), BORN).usual.feeds).toBeNull();
    expect(todayAndUsual(log({ feeds: days }), Date.parse(at(17, 12)), "2026-11-15").usual.feeds).toBeNull();
  });
});

it("splits a night between its days and counts a mixed diaper once", () => {
  const entries = log({ sleeps: [sleep(at(10, 22), at(11, 6))], diapers: [change(at(10, 9), "both"), change(at(10, 10), "pee")] });
  const now = Date.parse(at(12, 0));
  expect(dayTotals(entries, "2026-11-10", now)).toMatchObject({ sleepMs: 2 * HOUR, changes: 2, wet: 2, dirty: 1 });
  expect(dayTotals(entries, "2026-11-11", now)).toMatchObject({ sleepMs: 6 * HOUR, changes: 0 });
});

it("expects the next feed after the usual gap, unless one is running", () => {
  const feeds = [bottle(at(10, 6)), bottle(at(10, 9))];
  expect(nextFeed(log({ feeds }), 3 * HOUR)?.at).toBe(Date.parse(at(10, 12)));
  expect(nextFeed(log({ feeds }), null)).toBeNull();
  expect(nextFeed(log({ feeds: [...feeds, startBreastFeed({ ...seed(at(10, 11)), side: "left" })] }), 3 * HOUR)).toBeNull();
});

it("finds the busiest three hours, also across midnight, and only when there is a pattern", () => {
  const late = [10, 11, 12, 13, 14].flatMap((day) => [bottle(at(day, 23)), bottle(at(day, 0, 30)), bottle(at(day, 12))]);
  expect(busiestHours(log({ feeds: late }), "2026-11-10", "2026-11-14")).toMatchObject({ fromHour: 22, toHour: 1 });
  const even = Array.from({ length: 24 }, (_, hour) => bottle(at(10, hour)));
  expect(busiestHours(log({ feeds: even }), "2026-11-10", "2026-11-14")).toBeNull();
  expect(busiestHours(log({ feeds: late.slice(0, 6) }), "2026-11-10", "2026-11-14")).toBeNull();
});

it("keeps the longest sleep and the totals, without a forgotten timer", () => {
  const sleeps = [sleep(at(10, 1), at(10, 5)), sleep(at(11, 1), at(11, 7)), sleep(at(12, 0), at(12, 20))];
  const now = Date.parse(at(13, 0));
  expect(longestSleep(log({ sleeps }), now)).toEqual({ ms: 6 * HOUR, date: "2026-11-11" });
  expect(soFar(log({ sleeps, feeds: [bottle(at(9, 8), 120)] }), now)).toMatchObject({
    since: "2026-11-09",
    feeds: 1,
    bottleMl: 120,
    sleepMs: 10 * HOUR,
  });
  expect(soFar(log({}), now)).toBeNull();
});

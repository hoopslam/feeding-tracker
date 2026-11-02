import { describe, expect, it } from "vitest";

import {
  breastElapsedMs,
  buildBottleFeed,
  buildPastBreastFeed,
  feedsOnDate,
  nudgeOpenSegment,
  setOpenSegmentStart,
  pauseFeed,
  resumeFeed,
  sideTotalsMs,
  startBreastFeed,
  stopFeed,
  suggestedNextSide,
  summarizeFeeds,
  switchSide,
} from "@/domain/feeds";
import { feedContext, formulaMlPerDay } from "@/domain/ranges";

const ids = {
  id: "feed-1",
  householdId: "house-1",
  babyId: "baby-1",
};

describe("breastfeed timer", () => {
  it("counts elapsed time from timestamps and skips a paused gap", () => {
    let feed = startBreastFeed({ ...ids, side: "left", nowIso: "2026-10-25T00:00:00.000Z" });
    feed = pauseFeed(feed, "2026-10-25T00:10:00.000Z");
    feed = resumeFeed(feed, "right", "2026-10-25T00:30:00.000Z");
    const elapsed = breastElapsedMs(feed, Date.parse("2026-10-25T00:40:00.000Z"));
    expect(elapsed).toBe(20 * 60_000);
    expect(sideTotalsMs(feed, Date.parse("2026-10-25T00:40:00.000Z"))).toEqual({
      left: 10 * 60_000,
      right: 10 * 60_000,
    });
  });

  it("splits a session when the side changes", () => {
    let feed = startBreastFeed({ ...ids, side: "left", nowIso: "2026-10-25T00:00:00.000Z" });
    feed = switchSide(feed, "2026-10-25T00:05:00.000Z");
    const totals = sideTotalsMs(feed, Date.parse("2026-10-25T00:12:00.000Z"));
    expect(totals).toEqual({ left: 5 * 60_000, right: 7 * 60_000 });
    feed = stopFeed(feed, "2026-10-25T00:12:00.000Z");
    expect(feed.endedAt).toBe("2026-10-25T00:12:00.000Z");
    expect(feed.segments.every((segment) => segment.endedAt)).toBe(true);
  });

  it("changes the open segment start instead of ticking", () => {
    const feed = startBreastFeed({ ...ids, side: "right", nowIso: "2026-10-25T03:00:00.000Z" });
    const nudged = nudgeOpenSegment(feed, -2, "2026-10-25T03:04:00.000Z");
    expect(nudged.startedAt).toBe("2026-10-25T02:58:00.000Z");
    expect(breastElapsedMs(nudged, Date.parse("2026-10-25T03:04:00.000Z"))).toBe(6 * 60_000);
  });

  it("sets the open start from a picked time and refuses an impossible one", () => {
    let feed = startBreastFeed({ ...ids, side: "left", nowIso: "2026-10-25T03:00:00.000Z" });
    feed = switchSide(feed, "2026-10-25T03:10:00.000Z");
    const moved = setOpenSegmentStart(feed, "2026-10-25T03:12:00.000Z", "2026-10-25T03:20:00.000Z");
    expect(moved.startedAt).toBe("2026-10-25T03:00:00.000Z");
    expect(moved.segments[1]?.startedAt).toBe("2026-10-25T03:12:00.000Z");
    const future = setOpenSegmentStart(feed, "2026-10-25T03:30:00.000Z", "2026-10-25T03:20:00.000Z");
    expect(future).toBe(feed);
    const overlap = setOpenSegmentStart(feed, "2026-10-25T03:05:00.000Z", "2026-10-25T03:20:00.000Z");
    expect(overlap).toBe(feed);
  });

  it("ends a paused feed at the pause time", () => {
    let feed = startBreastFeed({ ...ids, side: "left", nowIso: "2026-10-25T00:00:00.000Z" });
    feed = pauseFeed(feed, "2026-10-25T00:08:00.000Z");
    feed = stopFeed(feed, "2026-10-25T00:20:00.000Z");
    expect(feed.endedAt).toBe("2026-10-25T00:08:00.000Z");
    expect(breastElapsedMs(feed, Date.parse("2026-10-25T00:20:00.000Z"))).toBe(8 * 60_000);
  });
});

describe("daily feed summary", () => {
  it("totals bottles, side minutes, and the mean interval", () => {
    const start = new Date(2026, 9, 25, 8, 0, 0, 0).toISOString();
    const second = new Date(2026, 9, 25, 11, 30, 0, 0).toISOString();
    const third = new Date(2026, 9, 25, 14, 0, 0, 0).toISOString();
    const breast = buildPastBreastFeed({
      ...ids,
      nowIso: start,
      startIso: start,
      leftMinutes: 8,
      rightMinutes: 6,
      firstSide: "left",
      note: null,
    });
    const bottleA = {
      ...breast,
      id: "b1",
      kind: "bottle" as const,
      startedAt: second,
      endedAt: second,
      segments: [],
      bottleMl: 90,
      bottleContents: "formula" as const,
    };
    const bottleB = { ...bottleA, id: "b2", startedAt: third, endedAt: third, bottleMl: 60 };
    const summary = summarizeFeeds([bottleB, breast, bottleA], Date.parse(third));
    expect(summary.feedCount).toBe(3);
    expect(summary.bottleMl).toBe(150);
    expect(summary.leftMinutes).toBe(8);
    expect(summary.rightMinutes).toBe(6);
    expect(summary.averageIntervalMinutes).toBe(180);
    expect(feedsOnDate([breast, bottleA], "2026-10-25")).toHaveLength(2);
  });
});

describe("suggested next side", () => {
  const at = "2026-10-27T08:00:00.000Z";

  function breast(id: string, firstSide: "left" | "right", endedAt: string, deletedAt: string | null = null) {
    const feed = buildPastBreastFeed({
      id,
      householdId: ids.householdId,
      babyId: ids.babyId,
      nowIso: endedAt,
      startIso: at,
      leftMinutes: firstSide === "left" ? 5 : 0,
      rightMinutes: firstSide === "right" ? 5 : 0,
      firstSide,
      note: null,
    });
    return deletedAt ? { ...feed, deletedAt, endedAt } : { ...feed, endedAt };
  }

  it("suggests the opposite of the side the last breastfeed ended on", () => {
    expect(suggestedNextSide([breast("left-end", "left", "2026-10-27T09:00:00.000Z")])).toBe("right");
    expect(suggestedNextSide([breast("right-end", "right", "2026-10-27T09:00:00.000Z")])).toBe("left");
  });

  it("uses the latest completed breastfeed when a bottle is newer", () => {
    const bottle = buildBottleFeed({
      id: "bottle",
      householdId: ids.householdId,
      babyId: ids.babyId,
      nowIso: "2026-10-27T12:00:00.000Z",
      ml: 90,
      contents: "formula",
      atIso: "2026-10-27T12:00:00.000Z",
      note: null,
    });
    const older = breast("older", "left", "2026-10-27T08:00:00.000Z");
    const newer = breast("newer", "right", "2026-10-27T10:00:00.000Z");
    expect(suggestedNextSide([bottle, older, newer])).toBe("left");
  });

  it("ignores an open timer and a deleted breastfeed", () => {
    const open = startBreastFeed({ ...ids, side: "left", nowIso: "2026-10-27T12:00:00.000Z" });
    const deleted = breast("gone", "right", "2026-10-27T11:00:00.000Z", "2026-10-27T11:30:00.000Z");
    const kept = breast("kept", "left", "2026-10-27T09:00:00.000Z");
    expect(suggestedNextSide([open, deleted, kept])).toBe("right");
    expect(suggestedNextSide([open])).toBeNull();
    expect(suggestedNextSide([])).toBeNull();
  });
});

describe("published feeding ranges", () => {
  it("uses 75 ml per 453 g", () => {
    expect(formulaMlPerDay(453)).toBe(75);
    expect(formulaMlPerDay(5500)).toBeCloseTo((5500 / 453) * 75, 8);
  });

  it("describes 8–12 feeds and the end-of-month bottle amount at 60 days", () => {
    const context = feedContext(60, 5500);
    expect(context.feedsPerDay).toEqual({ min: 8, max: 12 });
    expect(context.feedsNote).toBe("early");
    expect(context.formulaPerFeed).toEqual({ min: 90, max: 120, era: "endOfFirstMonth" });
    expect(context.formulaEveryHours).toEqual({ min: 3, max: 4 });
    expect(context.formulaDailyBandMl).toBeNull();
    expect(context.formulaCapMl).toBe(960);
  });

  it("uses the first-week per-feed amount and the 6-month figures at those ages", () => {
    expect(feedContext(3, 3200).formulaPerFeed).toEqual({ min: 30, max: 60, era: "firstWeek" });
    const six = feedContext(200, 7000);
    expect(six.feedsPerDay).toBeNull();
    expect(six.feedsNote).toBe("sixToTwelve");
    expect(six.formulaPerFeed).toEqual({ min: 180, max: 240, era: "sixMonths" });
    const four = feedContext(130, 6400);
    expect(four.feedsNote).toBe("onDemand");
    expect(four.formulaDailyBandMl).toEqual({ min: 900, max: 960 });
  });
});

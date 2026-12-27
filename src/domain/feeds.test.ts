import { describe, expect, it } from "vitest";

import {
  bottleDurationMs,
  breastElapsedMs,
  latestBottleDefaults,
  pauseFeed,
  resumeFeed,
  sideTotalsMs,
  startBottleFeed,
  startBreastFeed,
  stopFeed,
  suggestedNextSide,
} from "@/domain/feeds";
import type { Side } from "@/domain/types";

const ids = { id: "feed-1", householdId: "house-1", babyId: "baby-1" };
const minutes = (count: number) => count * 60_000;

describe("breastfeed time", () => {
  it("comes from timestamps and skips a paused gap", () => {
    let feed = startBreastFeed({ ...ids, side: "left", nowIso: "2026-10-25T00:00:00.000Z" });
    feed = pauseFeed(feed, "2026-10-25T00:10:00.000Z");
    feed = resumeFeed(feed, "right", "2026-10-25T00:30:00.000Z");
    const now = Date.parse("2026-10-25T00:40:00.000Z");
    expect(breastElapsedMs(feed, now)).toBe(minutes(20));
    expect(sideTotalsMs(feed, now)).toEqual({ left: minutes(10), right: minutes(10) });
  });

  it("ends a paused feed at the pause", () => {
    let feed = startBreastFeed({ ...ids, side: "left", nowIso: "2026-10-25T00:00:00.000Z" });
    feed = pauseFeed(feed, "2026-10-25T00:08:00.000Z");
    feed = stopFeed(feed, "2026-10-25T00:20:00.000Z");
    expect(feed.endedAt).toBe("2026-10-25T00:08:00.000Z");
    expect(breastElapsedMs(feed, Date.parse("2026-10-25T00:20:00.000Z"))).toBe(minutes(8));
  });
});

describe("bottles", () => {
  const start = "2026-10-27T08:00:00.000Z";
  const bottle = (id: string, ml: number, endedAt: string | null) => ({
    ...startBottleFeed({ ...ids, id, nowIso: start, ml, contents: "breast_milk" }),
    endedAt,
  });

  it("starts from the latest finished bottle", () => {
    expect(latestBottleDefaults([])).toEqual({ ml: 90, contents: "formula" });
    const feeds = [bottle("old", 60, "2026-10-27T09:00:00.000Z"), bottle("new", 110, "2026-10-27T12:00:00.000Z"), bottle("open", 200, null)];
    expect(latestBottleDefaults(feeds)).toEqual({ ml: 110, contents: "breast_milk" });
  });

  it("has no duration when the end equals the start", () => {
    expect(bottleDurationMs(bottle("point", 90, start), 0)).toBeNull();
    expect(bottleDurationMs(bottle("timed", 90, "2026-10-27T08:12:00.000Z"), 0)).toBe(minutes(12));
    expect(bottleDurationMs(bottle("open", 90, null), Date.parse(start) + minutes(3))).toBe(minutes(3));
  });
});

describe("suggested next side", () => {
  const breast = (id: string, side: Side, endedAt: string) =>
    stopFeed(startBreastFeed({ ...ids, id, side, nowIso: "2026-10-27T08:00:00.000Z" }), endedAt);

  it("is the opposite of the side the latest breastfeed ended on, even after a bottle", () => {
    const bottle = {
      ...startBottleFeed({ ...ids, id: "bottle", nowIso: "2026-10-27T12:00:00.000Z", ml: 90, contents: "formula" }),
      endedAt: "2026-10-27T12:10:00.000Z",
    };
    const older = breast("older", "left", "2026-10-27T08:10:00.000Z");
    const newer = breast("newer", "right", "2026-10-27T10:00:00.000Z");
    expect(suggestedNextSide([older])).toBe("right");
    expect(suggestedNextSide([bottle, older, newer])).toBe("left");
  });

  it("ignores a running timer and a deleted feed", () => {
    const open = startBreastFeed({ ...ids, side: "left", nowIso: "2026-10-27T12:00:00.000Z" });
    const deleted = { ...breast("gone", "right", "2026-10-27T11:00:00.000Z"), deletedAt: "2026-10-27T11:30:00.000Z" };
    expect(suggestedNextSide([open, deleted, breast("kept", "left", "2026-10-27T09:00:00.000Z")])).toBe("right");
    expect(suggestedNextSide([open])).toBeNull();
  });
});

import { describe, expect, it } from "vitest";

import {
  daysToRegainBirthWeight,
  percentChangeFromBirth,
  recentGainIntervals,
} from "@/domain/growth";
import { birthWeightGroup, velocityReference } from "@/domain/who";

describe("percent change from birth weight", () => {
  it("is the relative difference, including a loss", () => {
    expect(percentChangeFromBirth(3200, 3500)).toBeCloseTo(9.375, 8);
    expect(percentChangeFromBirth(3000, 3300)).toBeCloseTo(10, 8);
    expect(percentChangeFromBirth(3000, 2700)).toBeCloseTo(-10, 8);
    expect(percentChangeFromBirth(3346, 3346)).toBe(0);
  });

  it("rejects a non-positive birth weight", () => {
    expect(() => percentChangeFromBirth(0, 3000)).toThrow(/birth weight/);
  });
});

describe("days to regain birth weight", () => {
  const birth = "2026-08-26";

  it("uses the first later weigh-in at or above birth weight", () => {
    const days = daysToRegainBirthWeight(birth, 3200, [
      { measuredOn: "2026-09-06", weightG: 3250 },
      { measuredOn: "2026-08-29", weightG: 3000 },
    ]);
    expect(days).toBe(11);
  });

  it("ignores a birth-day measurement equal to birth weight", () => {
    const days = daysToRegainBirthWeight(birth, 3200, [
      { measuredOn: "2026-08-26", weightG: 3200 },
      { measuredOn: "2026-08-30", weightG: 3100 },
      { measuredOn: "2026-09-04", weightG: 3200 },
    ]);
    expect(days).toBe(9);
  });

  it("is null while every later weight stays under birth weight", () => {
    expect(
      daysToRegainBirthWeight(birth, 3200, [
        { measuredOn: "2026-09-02", weightG: 3000 },
        { measuredOn: "2026-09-10", weightG: 3150 },
      ]),
    ).toBeNull();
  });
});

describe("average daily gain", () => {
  it("divides the gram change by the calendar gap", () => {
    const [latest] = recentGainIntervals(
      [
        { measuredOn: "2026-10-01", weightG: 5000 },
        { measuredOn: "2026-10-11", weightG: 5300 },
      ],
      5,
      3,
    );
    expect(latest).toMatchObject({ days: 10, gramsPerDay: 30 });
  });

  it("withholds g/day when the gap is under 5 days", () => {
    const [latest] = recentGainIntervals(
      [
        { measuredOn: "2026-10-01", weightG: 5000 },
        { measuredOn: "2026-10-05", weightG: 5100 },
      ],
    );
    expect(latest).toMatchObject({ days: 4, gramsPerDay: null });
  });

  it("returns the most recent intervals first and keeps a loss as a negative number", () => {
    const intervals = recentGainIntervals([
      { measuredOn: "2026-09-01", weightG: 4000 },
      { measuredOn: "2026-09-11", weightG: 4300 },
      { measuredOn: "2026-09-21", weightG: 4500 },
      { measuredOn: "2026-10-01", weightG: 4450 },
      { measuredOn: "2026-10-11", weightG: 4700 },
    ]);
    expect(intervals).toHaveLength(3);
    expect(intervals[0]).toMatchObject({ fromDate: "2026-10-01", toDate: "2026-10-11", gramsPerDay: 25 });
    expect(intervals[1]).toMatchObject({ gramsPerDay: -5 });
    expect(intervals[2]?.fromDate).toBe("2026-09-11");
  });
});

describe("WHO velocity reference", () => {
  it("uses the birth-weight group table before 60 days", () => {
    expect(birthWeightGroup(3200)).toBe("3000-3500");
    expect(birthWeightGroup(2500)).toBe("2500-3000");
    expect(birthWeightGroup(4000)).toBe("4000+");
    expect(birthWeightGroup(1999)).toBeNull();

    const boys = velocityReference({
      sex: "male",
      birthWeightG: 3200,
      fromDay: 30,
      toDay: 40,
    });
    expect(boys).toMatchObject({
      source: "who-0-60",
      windowId: "28-42",
      median: 40,
      low: 31,
      high: null,
      group: "3000-3500",
    });

    const girls = velocityReference({
      sex: "female",
      birthWeightG: 2800,
      fromDay: 1,
      toDay: 6,
    });
    expect(girls).toMatchObject({ windowId: "0-7", median: 21, group: "2500-3000" });
  });

  it("falls back to the all-birth-weights column under 2000 g", () => {
    const reference = velocityReference({
      sex: "male",
      birthWeightG: 1900,
      fromDay: 0,
      toDay: 6,
    });
    expect(reference).toMatchObject({
      group: "all",
      usedAllBirthWeights: true,
      median: 21,
    });
  });

  it("converts the 1-month increment table to g/day after 60 days", () => {
    const reference = velocityReference({
      sex: "male",
      birthWeightG: 3200,
      fromDay: 70,
      toDay: 80,
    });
    // Boys 2–3 months: median 815 g over 30 days, −1 SD 585 g, +1 SD 1061 g.
    expect(reference?.source).toBe("who-1mo");
    expect(reference?.windowId).toBe("2-3m");
    expect(reference?.median).toBeCloseTo(815 / 30, 8);
    expect(reference?.low).toBeCloseTo(585 / 30, 8);
    expect(reference?.high).toBeCloseTo(1061 / 30, 8);
  });
});

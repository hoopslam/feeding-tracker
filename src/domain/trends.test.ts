import { describe, expect, it } from "vitest";

import { calendarDaysBetween, localDateTimeToIso } from "@/domain/dates";
import type { BottleContents, Feed } from "@/domain/types";
import {
  dailyFeedVolume,
  interpolateWeightG,
  monthlyWeightGain,
  weightPoints,
} from "@/domain/trends";

const birth = "2026-08-26";

function bottle(date: string, ml: number, contents: BottleContents | null, id: string): Feed {
  const startedAt = localDateTimeToIso(date, "09:00");
  return {
    id,
    householdId: "h",
    babyId: "b",
    kind: "bottle",
    startedAt,
    endedAt: startedAt,
    segments: [],
    bottleMl: ml,
    bottleContents: contents,
    note: null,
    createdAt: startedAt,
    updatedAt: startedAt,
    deletedAt: null,
  };
}

function breast(date: string, minutes: number, id: string): Feed {
  const startedAt = localDateTimeToIso(date, "08:00");
  const endedAt = new Date(Date.parse(startedAt) + minutes * 60_000).toISOString();
  return {
    id,
    householdId: "h",
    babyId: "b",
    kind: "breast",
    startedAt,
    endedAt,
    segments: [{ side: "left", startedAt, endedAt }],
    bottleMl: null,
    bottleContents: null,
    note: null,
    createdAt: startedAt,
    updatedAt: startedAt,
    deletedAt: null,
  };
}

describe("weight interpolation", () => {
  const points = [
    { day: 0, weightG: 3000 },
    { day: 10, weightG: 3400 },
  ];

  it("returns the recorded point and the point halfway between", () => {
    expect(interpolateWeightG(points, 0)).toBe(3000);
    expect(interpolateWeightG(points, 10)).toBe(3400);
    expect(interpolateWeightG(points, 5)).toBe(3200);
  });

  it("does not extrapolate past the first or last weigh-in", () => {
    expect(interpolateWeightG(points, -1)).toBeNull();
    expect(interpolateWeightG(points, 11)).toBeNull();
    expect(interpolateWeightG([], 0)).toBeNull();
  });

  it("lets a same-day weigh-in replace birth weight", () => {
    const built = weightPoints(birth, 3300, [
      { measuredOn: birth, weightG: 3200 },
      { measuredOn: "2026-09-23", weightG: 4000 },
    ]);
    expect(built).toEqual([
      { day: 0, weightG: 3200 },
      { day: 28, weightG: 4000 },
    ]);
  });
});

describe("monthly weight gain", () => {
  it("computes g/day and total grams for a month bracketed by weigh-ins", () => {
    const months = monthlyWeightGain({
      birthDate: birth,
      birthWeightG: 3300,
      sex: "male",
      weights: [{ measuredOn: "2026-09-23", weightG: 4000 }],
      today: "2026-10-25",
    });
    const first = months[0];
    expect(first?.id).toBe("0-4w");
    expect(first?.status).toBe("gain");
    expect(first?.coveredEndDay).toBe(28);
    expect(first?.totalGainG).toBe(700);
    expect(first?.gramsPerDay).toBe(25);
    expect(first?.reference.medianGPerDay).toBeCloseTo(1023 / 28, 6);
    expect(first?.reference.lowGPerDay).toBeCloseTo(694 / 28, 6);
    expect(first?.reference.highGPerDay).toBeCloseTo(1325 / 28, 6);
  });

  it("marks a finished month as not enough when the end is past the last weigh-in", () => {
    const months = monthlyWeightGain({
      birthDate: birth,
      birthWeightG: 3300,
      sex: "male",
      weights: [{ measuredOn: "2026-09-05", weightG: 3600 }],
      today: "2026-10-25",
    });
    expect(months.find((month) => month.id === "0-4w")?.status).toBe("insufficient");
    expect(months.find((month) => month.id === "0-4w")?.gramsPerDay).toBeNull();
    expect(months.find((month) => month.id === "4w-2m")?.status).toBe("insufficient");
  });

  it("uses the last real day for an open month and does not extend to the month end", () => {
    const today = "2026-09-05";
    const age = calendarDaysBetween(birth, today);
    expect(age).toBe(10);
    const months = monthlyWeightGain({
      birthDate: birth,
      birthWeightG: 3300,
      sex: "male",
      weights: [{ measuredOn: today, weightG: 3700 }],
      today,
    });
    const first = months[0];
    expect(first?.status).toBe("partial");
    expect(first?.coveredEndDay).toBe(10);
    expect(first?.endDay).toBe(28);
    expect(first?.totalGainG).toBe(400);
    expect(first?.gramsPerDay).toBe(40);
    expect(months.some((month) => month.startDay > age)).toBe(false);
  });
});

describe("daily feed volume", () => {
  const today = "2026-10-25";
  const feeds = [
    bottle(today, 90, "breast_milk", "a"),
    bottle(today, 60, "formula", "b"),
    bottle(today, 30, null, "c"),
    breast(today, 12, "d"),
    breast("2026-10-24", 8, "e"),
  ];

  it("splits bottle ml and keeps breastfeeding as minutes and sessions", () => {
    const rows = dailyFeedVolume({
      feeds,
      birthDate: birth,
      birthWeightG: 3300,
      weights: [],
      today,
      window: "14",
      nowMs: Date.parse("2026-10-25T12:00:00.000Z"),
    });
    expect(rows).toHaveLength(14);
    expect(rows[0]?.date).toBe("2026-10-12");
    expect(rows[0]?.bottleMl).toBe(0);
    expect(rows[0]?.breastSessions).toBe(0);
    const yesterday = rows.find((row) => row.date === "2026-10-24");
    expect(yesterday?.breastMinutes).toBeCloseTo(8, 5);
    expect(yesterday?.breastSessions).toBe(1);
    expect(yesterday?.bottleMl).toBe(0);
    const day = rows[rows.length - 1];
    expect(day?.breastMilkMl).toBe(90);
    expect(day?.formulaMl).toBe(60);
    expect(day?.unspecifiedMl).toBe(30);
    expect(day?.bottleMl).toBe(180);
    expect(day?.breastSessions).toBe(1);
    expect(day?.breastMinutes).toBeCloseTo(12, 5);
    expect(day?.referenceBandMl).toBeNull();
    expect(day?.typicalDailyMl).toBe(Math.round((3300 / 453) * 75));
  });

  it("shows the 4-month daily range only on days that handout covers", () => {
    const fourMonths = "2026-12-26";
    expect(calendarDaysBetween(birth, fourMonths)).toBe(122);
    const rows = dailyFeedVolume({
      feeds: [],
      birthDate: birth,
      birthWeightG: 3300,
      weights: [],
      today: fourMonths,
      window: "14",
      nowMs: Date.parse("2026-12-26T12:00:00.000Z"),
    });
    const onBand = rows.find((row) => row.date === fourMonths);
    const before = rows.find((row) => row.ageDays === 121);
    expect(onBand?.referenceBandMl).toEqual({ min: 900, max: 960 });
    expect(before?.referenceBandMl).toBeNull();
  });

  it("uses the weigh-in recorded on or before that day for the typical amount", () => {
    const rows = dailyFeedVolume({
      feeds: [],
      birthDate: birth,
      birthWeightG: 3300,
      weights: [{ measuredOn: "2026-10-20", weightG: 4530 }],
      today,
      window: "14",
      nowMs: Date.parse("2026-10-25T12:00:00.000Z"),
    });
    const before = rows.find((row) => row.date === "2026-10-19");
    const onDay = rows.find((row) => row.date === "2026-10-20");
    expect(before?.typicalDailyMl).toBe(Math.round((3300 / 453) * 75));
    expect(onDay?.typicalDailyMl).toBe(750);
  });

  it("starts all-time on the birth date", () => {
    const rows = dailyFeedVolume({
      feeds: [],
      birthDate: birth,
      birthWeightG: 3300,
      weights: [],
      today,
      window: "all",
      nowMs: Date.parse("2026-10-25T12:00:00.000Z"),
    });
    expect(rows[0]?.date).toBe(birth);
    expect(rows[rows.length - 1]?.date).toBe(today);
    expect(rows).toHaveLength(calendarDaysBetween(birth, today) + 1);
  });
});

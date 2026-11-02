import { addDays, calendarDaysBetween, localDateKey } from "@/domain/dates";
import { summarizeFeeds } from "@/domain/feeds";
import { feedContext, formulaMlPerDay } from "@/domain/ranges";
import type { BottleContents, Feed, Sex } from "@/domain/types";
import { monthlyGainWindows, type MonthlyGainWindow } from "@/domain/who";

export type VolumeWindow = "14" | "30" | "all";

export type WeighPoint = { day: number; weightG: number };

export type DailyVolume = {
  date: string;
  ageDays: number;
  breastMilkMl: number;
  formulaMl: number;
  unspecifiedMl: number;
  bottleMl: number;
  breastMinutes: number;
  breastSessions: number;
  /** Bright Futures 4-month daily range, when that handout applies. Otherwise null. */
  referenceBandMl: { min: number; max: number } | null;
  /** AAP daily amount for the weight recorded on or before this day. */
  typicalDailyMl: number;
  /** 150–200 ml/kg/day from the latest known weight. Upper bound stops at 1000 ml. */
  formulaRangeMinMl: number;
  formulaRangeMaxMl: number;
};

export type MonthGainStatus = "gain" | "partial" | "insufficient";

export type MonthGain = {
  id: string;
  startDay: number;
  endDay: number;
  coveredEndDay: number | null;
  status: MonthGainStatus;
  gramsPerDay: number | null;
  totalGainG: number | null;
  reference: Pick<MonthlyGainWindow, "medianGPerDay" | "lowGPerDay" | "highGPerDay">;
};

/**
 * Birth weight plus dated weigh-ins. A later entry on the same day replaces the earlier one.
 * Weigh-ins before the birth date are dropped.
 */
export function weightPoints(
  birthDate: string,
  birthWeightG: number,
  weights: readonly { measuredOn: string; weightG: number }[],
): WeighPoint[] {
  const byDay = new Map<number, number>();
  byDay.set(0, birthWeightG);
  const sorted = [...weights].sort((a, b) => a.measuredOn.localeCompare(b.measuredOn));
  for (const weight of sorted) {
    const day = calendarDaysBetween(birthDate, weight.measuredOn);
    if (day < 0) continue;
    byDay.set(day, weight.weightG);
  }
  return [...byDay.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([day, weightG]) => ({ day, weightG }));
}

/**
 * Linear weight between recorded points.
 * Returns null outside the first and last point, so nothing is extrapolated.
 */
export function interpolateWeightG(points: readonly WeighPoint[], day: number): number | null {
  if (!Number.isFinite(day) || points.length === 0) return null;
  const sorted = [...points].sort((a, b) => a.day - b.day);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (!first || !last || day < first.day || day > last.day) return null;
  for (let index = 0; index < sorted.length; index += 1) {
    const point = sorted[index];
    if (!point) continue;
    if (point.day === day) return point.weightG;
    const next = sorted[index + 1];
    if (!next || day > next.day) continue;
    const span = next.day - point.day;
    if (span <= 0) return null;
    return point.weightG + ((next.weightG - point.weightG) * (day - point.day)) / span;
  }
  return null;
}

function recordedWeight(points: readonly WeighPoint[], ageDays: number, birthWeightG: number): number {
  let weight = birthWeightG;
  for (const point of points) {
    if (point.day <= ageDays) weight = point.weightG;
  }
  return weight;
}

function datesForWindow(birthDate: string, today: string, window: VolumeWindow): string[] {
  if (today < birthDate) return [];
  const start = window === "all" ? birthDate : addDays(today, window === "14" ? -13 : -29);
  const first = start < birthDate ? birthDate : start;
  const dates: string[] = [];
  for (let date = first; date <= today; date = addDays(date, 1)) dates.push(date);
  return dates;
}

/**
 * One row per calendar day. Bottle ml is split by what was logged.
 * Breastfeeding stays in minutes and session count. Days with no feeds are zeros.
 */
export function dailyFeedVolume(input: {
  feeds: readonly Feed[];
  birthDate: string;
  birthWeightG: number;
  weights: readonly { measuredOn: string; weightG: number }[];
  today: string;
  window: VolumeWindow;
  nowMs: number;
}): DailyVolume[] {
  const points = weightPoints(input.birthDate, input.birthWeightG, input.weights);
  const active = input.feeds.filter((feed) => feed.deletedAt == null);
  return datesForWindow(input.birthDate, input.today, input.window).map((date) => {
    const dayFeeds = active.filter((feed) => localDateKey(feed.startedAt) === date);
    let breastMilkMl = 0;
    let formulaMl = 0;
    let unspecifiedMl = 0;
    let breastSessions = 0;
    for (const feed of dayFeeds) {
      if (feed.kind === "breast") {
        breastSessions += 1;
        continue;
      }
      if (feed.kind !== "bottle" || feed.bottleMl == null) continue;
      const contents: BottleContents | null = feed.bottleContents;
      if (contents === "formula") formulaMl += feed.bottleMl;
      else if (contents === "breast_milk") breastMilkMl += feed.bottleMl;
      else unspecifiedMl += feed.bottleMl;
    }
    const summary = summarizeFeeds(
      dayFeeds.filter((feed) => feed.kind === "breast"),
      input.nowMs,
    );
    const ageDays = Math.max(0, calendarDaysBetween(input.birthDate, date));
    const weightG = recordedWeight(points, ageDays, input.birthWeightG);
    const context = feedContext(ageDays, weightG);
    return {
      date,
      ageDays,
      breastMilkMl,
      formulaMl,
      unspecifiedMl,
      bottleMl: breastMilkMl + formulaMl + unspecifiedMl,
      breastMinutes: summary.breastMinutes,
      breastSessions,
      referenceBandMl: context.formulaDailyBandMl,
      typicalDailyMl: Math.round(formulaMlPerDay(weightG)),
      formulaRangeMinMl: Math.round((weightG / 1000) * 150),
      formulaRangeMaxMl: Math.round(Math.min(1000, (weightG / 1000) * 200)),
    };
  });
}

/**
 * g/day and total grams for each WHO month of age the baby has reached.
 * A finished month needs weights that bracket both ends.
 * An open month can end on the last real weigh-in inside it.
 * Anything else is `insufficient` and carries no invented rate.
 */
export function monthlyWeightGain(input: {
  birthDate: string;
  birthWeightG: number;
  sex: Sex;
  weights: readonly { measuredOn: string; weightG: number }[];
  today: string;
}): MonthGain[] {
  if (input.today < input.birthDate) return [];
  const ageDays = calendarDaysBetween(input.birthDate, input.today);
  const points = weightPoints(input.birthDate, input.birthWeightG, input.weights).filter(
    (point) => point.day <= ageDays,
  );
  const months: MonthGain[] = [];
  for (const window of monthlyGainWindows(input.sex)) {
    if (window.startDay > ageDays) break;
    const reference = {
      medianGPerDay: window.medianGPerDay,
      lowGPerDay: window.lowGPerDay,
      highGPerDay: window.highGPerDay,
    };
    const startWeight = interpolateWeightG(points, window.startDay);
    const complete = ageDays >= window.endDay;
    if (complete) {
      const endWeight = interpolateWeightG(points, window.endDay);
      months.push(
        startWeight == null || endWeight == null
          ? blankMonth(window, reference)
          : measuredMonth(window, reference, window.endDay, startWeight, endWeight, "gain"),
      );
      continue;
    }
    if (startWeight == null) {
      months.push(blankMonth(window, reference));
      continue;
    }
    const todayWeight = interpolateWeightG(points, ageDays);
    if (todayWeight != null && ageDays > window.startDay) {
      months.push(measuredMonth(window, reference, ageDays, startWeight, todayWeight, "partial"));
      continue;
    }
    const inside = points.filter((point) => point.day > window.startDay && point.day <= ageDays);
    const last = inside[inside.length - 1];
    if (!last) {
      months.push(blankMonth(window, reference));
      continue;
    }
    months.push(measuredMonth(window, reference, last.day, startWeight, last.weightG, "partial"));
  }
  return months;
}

function blankMonth(window: MonthlyGainWindow, reference: MonthGain["reference"]): MonthGain {
  return {
    id: window.id,
    startDay: window.startDay,
    endDay: window.endDay,
    coveredEndDay: null,
    status: "insufficient",
    gramsPerDay: null,
    totalGainG: null,
    reference,
  };
}

function measuredMonth(
  window: MonthlyGainWindow,
  reference: MonthGain["reference"],
  coveredEndDay: number,
  startWeight: number,
  endWeight: number,
  status: "gain" | "partial",
): MonthGain {
  const days = coveredEndDay - window.startDay;
  const totalGainG = endWeight - startWeight;
  return {
    id: window.id,
    startDay: window.startDay,
    endDay: window.endDay,
    coveredEndDay,
    status,
    gramsPerDay: totalGainG / days,
    totalGainG,
    reference,
  };
}

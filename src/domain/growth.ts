import { calendarDaysBetween } from "@/domain/dates";

/** Minimum gap before a g/day figure is shown. Shorter gaps are mostly scale noise. */
export const MIN_GAIN_DAYS = 5;

export type WeighIn = {
  measuredOn: string;
  weightG: number;
};

/**
 * Percent change from birth weight.
 * Positive means above birth weight. `(latest − birth) / birth × 100`.
 */
export function percentChangeFromBirth(birthWeightG: number, weightG: number): number {
  if (!(birthWeightG > 0)) throw new Error("birth weight must be positive");
  if (!(weightG > 0)) throw new Error("weight must be positive");
  return ((weightG - birthWeightG) / birthWeightG) * 100;
}

/**
 * Age in days of the first weigh-in on or above birth weight.
 * A measurement on the birth date is the birth weight itself, so it is skipped.
 * Returns null when no later weigh-in has reached birth weight.
 */
export function daysToRegainBirthWeight(
  birthDate: string,
  birthWeightG: number,
  weights: readonly WeighIn[],
): number | null {
  if (!(birthWeightG > 0)) throw new Error("birth weight must be positive");
  const sorted = [...weights].sort((a, b) => a.measuredOn.localeCompare(b.measuredOn));
  for (const weight of sorted) {
    if (weight.measuredOn <= birthDate) continue;
    if (weight.weightG >= birthWeightG) {
      return calendarDaysBetween(birthDate, weight.measuredOn);
    }
  }
  return null;
}

export type GainInterval = {
  fromDate: string;
  toDate: string;
  fromG: number;
  toG: number;
  days: number;
  /** Null when the gap is under {@link MIN_GAIN_DAYS} or the dates are not in order. */
  gramsPerDay: number | null;
};

/**
 * Consecutive weigh-in gaps, most recent first.
 * `gramsPerDay` is set only when the gap is at least `minDays`.
 */
export function recentGainIntervals(
  weights: readonly WeighIn[],
  minDays: number = MIN_GAIN_DAYS,
  limit = 3,
): GainInterval[] {
  const sorted = [...weights].sort((a, b) => {
    const byDate = a.measuredOn.localeCompare(b.measuredOn);
    if (byDate !== 0) return byDate;
    return a.weightG - b.weightG;
  });
  const intervals: GainInterval[] = [];
  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1];
    const current = sorted[index];
    if (!previous || !current) continue;
    const days = calendarDaysBetween(previous.measuredOn, current.measuredOn);
    intervals.push({
      fromDate: previous.measuredOn,
      toDate: current.measuredOn,
      fromG: previous.weightG,
      toG: current.weightG,
      days,
      gramsPerDay: days >= minDays ? (current.weightG - previous.weightG) / days : null,
    });
  }
  return intervals.slice(-limit).reverse();
}

/** Latest weigh-in by calendar date. Ties keep the later item in the input. */
export function latestWeighIn(weights: readonly WeighIn[]): WeighIn | null {
  let latest: WeighIn | null = null;
  for (const weight of weights) {
    if (!latest || weight.measuredOn >= latest.measuredOn) latest = weight;
  }
  return latest;
}

export type WeightDelta = {
  latestG: number;
  measuredOn: string;
  deltaG: number;
  /** Previous weigh-in when one exists. Otherwise the change is from birth. */
  basis: "birth" | "previous";
  previousOn: string | null;
};

/** Home weight card: latest weight, and gain since the previous weigh-in or birth. */
export function latestWeightDelta(
  birthWeightG: number,
  birthDate: string,
  weights: readonly WeighIn[],
): WeightDelta {
  const sorted = weights
    .map((weight, index) => ({ weight, index }))
    .sort((a, b) => {
      const byDate = a.weight.measuredOn.localeCompare(b.weight.measuredOn);
      if (byDate !== 0) return byDate;
      return a.index - b.index;
    })
    .map((item) => item.weight);
  const latest = sorted[sorted.length - 1];
  if (!latest) {
    return {
      latestG: birthWeightG,
      measuredOn: birthDate,
      deltaG: 0,
      basis: "birth",
      previousOn: null,
    };
  }
  const previous = sorted.length >= 2 ? sorted[sorted.length - 2] : null;
  if (previous) {
    return {
      latestG: latest.weightG,
      measuredOn: latest.measuredOn,
      deltaG: latest.weightG - previous.weightG,
      basis: "previous",
      previousOn: previous.measuredOn,
    };
  }
  return {
    latestG: latest.weightG,
    measuredOn: latest.measuredOn,
    deltaG: latest.weightG - birthWeightG,
    basis: "birth",
    previousOn: null,
  };
}

import { calendarDaysBetween } from "@/domain/dates";

type WeighIn = {
  measuredOn: string;
  weightG: number;
};

type WeightDelta = {
  latestG: number;
  measuredOn: string;
  deltaG: number;
  /** Previous weigh-in when one exists. Otherwise the change is from birth. */
  basis: "birth" | "previous";
  previousOn: string | null;
};

/** Latest weight, and gain since the previous weigh-in or birth. */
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

/** The change per week between the latest weigh-in and the newest one at least seven days before it. */
export function weeklyGain(weights: readonly WeighIn[]): { gramsPerWeek: number; sinceOn: string } | null {
  // Of two on one date, the later in the list is the newer, as above.
  const byDate = [...weights].sort((a, b) => a.measuredOn.localeCompare(b.measuredOn));
  const latest = byDate.pop();
  if (!latest) return null;
  const before = byDate.reverse().find((row) => calendarDaysBetween(row.measuredOn, latest.measuredOn) >= 7);
  if (!before) return null;
  const days = calendarDaysBetween(before.measuredOn, latest.measuredOn);
  return { gramsPerWeek: ((latest.weightG - before.weightG) / days) * 7, sinceOn: before.measuredOn };
}

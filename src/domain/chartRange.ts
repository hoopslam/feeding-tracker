import { addDays } from "@/domain/dates";

/** Which days a bar chart shows, and round numbers for its axis. */

export type ChartRange = "7" | "30" | "month";

/**
 * Days in the chart, oldest first, never before birth. Seven days are the last seven full
 * ones, so a half-finished today does not pull their average down.
 */
export function chartDays(range: ChartRange, month: string, today: string, birthDate: string): string[] {
  const start = range === "month" ? `${month}-01` : addDays(today, range === "7" ? -7 : -29);
  const end = range === "month" ? addDays(`${shiftMonth(month, 1)}-01`, -1) : range === "7" ? addDays(today, -1) : today;
  const days: string[] = [];
  for (let day = start < birthDate ? birthDate : start; day <= end && day <= today; day = addDays(day, 1)) {
    days.push(day);
  }
  return days;
}

/** Moves a `YYYY-MM` month. */
export function shiftMonth(month: string, by: number): string {
  const [year = 2000, number = 1] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7);
}

/** Axis ticks from zero, using the smallest step that needs at most five of them above it. */
export function axisTicks(max: number, steps: readonly number[]): number[] {
  const step = steps.find((candidate) => max / candidate <= 5) ?? steps[steps.length - 1] ?? 1;
  const count = Math.max(2, Math.ceil(max / step));
  return Array.from({ length: count + 1 }, (_, index) => index * step);
}

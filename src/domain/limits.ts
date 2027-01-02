/**
 * How long something can last before it looks like a forgotten entry. Anything longer stays in
 * the log but out of averages and records, and Home stops counting it.
 */

const HOUR_MS = 3_600_000;

const LIMITS_MS = {
  /** Start to start. */
  feedGap: 12 * HOUR_MS,
  changeGap: 12 * HOUR_MS,
  /** The end of one sleep to the start of the next. */
  awake: 14 * HOUR_MS,
  /** One sleep, finished or still running. */
  sleep: 14 * HOUR_MS,
  /** The end of one tummy time to now. */
  tummyGap: 24 * HOUR_MS,
  /** One tummy time, finished or still running. */
  tummy: 2 * HOUR_MS,
} as const;

/** Exactly at the limit still counts. */
export function isOverLimit(what: keyof typeof LIMITS_MS, ms: number): boolean {
  return ms > LIMITS_MS[what];
}

/** Also binds the SQL behind the sleep chart. */
export const SLEEP_LIMIT_HOURS = LIMITS_MS.sleep / HOUR_MS;

/** Also the most a form accepts for one tummy time. */
export const TUMMY_LIMIT_MINUTES = LIMITS_MS.tummy / 60_000;

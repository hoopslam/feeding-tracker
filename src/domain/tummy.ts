import type { NewRow } from "@/domain/feeds";
import { startSleep } from "@/domain/sleep";
import type { TummyTime } from "@/domain/types";

const MINUTE_MS = 60_000;

/** The lengths that can be logged in one tap, just after they happened. */
export const QUICK_MINUTES = [3, 5] as const;

/** A running one. It has the same shape as a sleep. */
export const startTummy: (input: NewRow) => TummyTime = startSleep;

/** One that ended just now, for hands that were busy while it happened. */
export function finishedTummy(input: NewRow, minutes: number): TummyTime {
  const startedAt = new Date(Date.parse(input.nowIso) - minutes * MINUTE_MS).toISOString();
  return { ...startTummy(input), startedAt, endedAt: input.nowIso };
}

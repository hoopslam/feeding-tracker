import { addDays, localDateKey, localDayIsoRange } from "@/domain/dates";
import type { ActivityLog } from "@/domain/session";
import { clipToLocalDay } from "@/domain/sleep";
import type { DiaperKind } from "@/domain/types";

/** Where one day's entries sit on the 24-hour clock, as fractions of that day from 0 to 1. */
type DayMarks = {
  feeds: { id: string; from: number; to: number }[];
  sleeps: { id: string; from: number; to: number }[];
  changes: { id: string; at: number; kind: DiaperKind }[];
};

export function dayMarks(log: ActivityLog, day: string, nowMs: number): DayMarks {
  const { startIso, endIso } = localDayIsoRange(day);
  const start = Date.parse(startIso);
  // A day with a clock change is 23 or 25 hours long.
  const length = Date.parse(endIso) - start;
  const fraction = (ms: number) => (ms - start) / length;
  const spans = (rows: ActivityLog["sleeps"] | ActivityLog["feeds"]) =>
    rows.flatMap((row) => {
      const clip = clipToLocalDay(row.startedAt, row.endedAt, day, nowMs);
      if (clip) return [{ id: row.id, from: fraction(clip.fromMs), to: fraction(clip.toMs) }];
      // Older bottles were saved without a length, so they are a single moment.
      if (row.endedAt !== row.startedAt || localDateKey(row.startedAt) !== day) return [];
      const at = fraction(Date.parse(row.startedAt));
      return [{ id: row.id, from: at, to: at }];
    });
  return {
    feeds: spans(log.feeds),
    sleeps: spans(log.sleeps),
    changes: log.diapers
      .filter((row) => localDateKey(row.at) === day)
      .map((row) => ({ id: row.id, at: fraction(Date.parse(row.at)), kind: row.kind })),
  };
}

/** Local days that have at least one entry, for the calendar's dots. */
export function loggedDays(log: ActivityLog): Set<string> {
  const days = new Set(log.diapers.map((row) => localDateKey(row.at)));
  for (const row of [...log.feeds, ...log.sleeps]) {
    const last = localDateKey(row.endedAt ?? row.startedAt);
    for (let day = localDateKey(row.startedAt); day <= last; day = addDays(day, 1)) days.add(day);
  }
  return days;
}

import { localDateKey } from "@/domain/dates";
import type { ActivityLog } from "@/domain/session";
import type { Diaper, Feed, Sleep } from "@/domain/types";

export type ActivityItem =
  | { kind: "feed"; at: string; feed: Feed }
  | { kind: "diaper"; at: string; diaper: Diaper }
  | { kind: "sleep"; at: string; sleep: Sleep };

export type TimelineFilter = "all" | ActivityItem["kind"];

export type TimelineRow = {
  id: string;
  item: ActivityItem;
  day: string;
  /** First row of its day, so it carries the date heading. */
  opensDay: boolean;
  /** Start-to-start gap to the next newer row. Only set when one kind is listed. */
  gapMs: number | null;
};

/** Feeds, changes, and sleep in one list, newest first. */
export function buildTimeline(log: ActivityLog, filter: TimelineFilter = "all"): TimelineRow[] {
  const wants = (kind: ActivityItem["kind"]) => filter === "all" || filter === kind;
  const items: { id: string; item: ActivityItem }[] = [];
  if (wants("feed")) {
    for (const feed of log.feeds) items.push({ id: feed.id, item: { kind: "feed", at: feed.startedAt, feed } });
  }
  if (wants("diaper")) {
    for (const diaper of log.diapers) items.push({ id: diaper.id, item: { kind: "diaper", at: diaper.at, diaper } });
  }
  if (wants("sleep")) {
    for (const sleep of log.sleeps) items.push({ id: sleep.id, item: { kind: "sleep", at: sleep.startedAt, sleep } });
  }
  items.sort((a, b) => (a.item.at === b.item.at ? (a.id < b.id ? 1 : -1) : a.item.at < b.item.at ? 1 : -1));
  let newer: TimelineRow | null = null;
  return items.map(({ id, item }) => {
    const day = localDateKey(item.at);
    const gapMs = filter !== "all" && newer ? Date.parse(newer.item.at) - Date.parse(item.at) : null;
    newer = { id, item, day, opensDay: newer?.day !== day, gapMs };
    return newer;
  });
}

type LatestFacts = { feed: Feed | null; diaper: Diaper | null; sleep: Sleep | null };

/** The newest finished feed and sleep, and the newest change. */
export function latestFacts(log: ActivityLog): LatestFacts {
  return {
    feed: newest(log.feeds, (row) => (row.endedAt ? row.startedAt : null)),
    diaper: newest(log.diapers, (row) => row.at),
    sleep: newest(log.sleeps, (row) => row.endedAt),
  };
}

function newest<T>(rows: readonly T[], time: (row: T) => string | null): T | null {
  let best: { row: T; at: string } | null = null;
  for (const row of rows) {
    const at = time(row);
    if (at && (!best || at > best.at)) best = { row, at };
  }
  return best?.row ?? null;
}

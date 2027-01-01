import { localDateKey } from "@/domain/dates";
import { isOverLimit } from "@/domain/limits";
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

/**
 * How long it has been since the newest entry of its kind: from the start of a feed, from a
 * change, or from waking up. Null while it is still running. `stale` means a change or a sleep
 * was probably not logged, so the time should not be shown.
 */
export function sinceLast(item: ActivityItem, nowMs: number): { ms: number; stale: boolean } | null {
  if (item.kind === "feed") {
    return item.feed.endedAt == null ? null : { ms: elapsed(item.at, nowMs), stale: false };
  }
  if (item.kind === "diaper") {
    const ms = elapsed(item.at, nowMs);
    return { ms, stale: isOverLimit("changeGap", ms) };
  }
  if (item.sleep.endedAt == null) return null;
  const ms = elapsed(item.sleep.endedAt, nowMs);
  return { ms, stale: isOverLimit("awake", ms) };
}

function elapsed(fromIso: string, nowMs: number): number {
  return Math.max(0, nowMs - Date.parse(fromIso));
}

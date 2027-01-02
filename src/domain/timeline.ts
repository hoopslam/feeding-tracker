import { localDateKey } from "@/domain/dates";
import { isOverLimit } from "@/domain/limits";
import type { ActivityLog } from "@/domain/session";
import type { Diaper, Feed, Sleep, TummyTime } from "@/domain/types";

export type ActivityItem =
  | { kind: "feed"; at: string; feed: Feed }
  | { kind: "diaper"; at: string; diaper: Diaper }
  | { kind: "sleep"; at: string; sleep: Sleep }
  | { kind: "tummy"; at: string; tummy: TummyTime };

export type TimelineRow = {
  id: string;
  item: ActivityItem;
  day: string;
  /** First row of its day, so it carries the date heading. */
  opensDay: boolean;
  /** Start-to-start gap to the next newer row. */
  gapMs: number | null;
};

function itemsOf(log: ActivityLog, kind: ActivityItem["kind"]): { id: string; item: ActivityItem }[] {
  if (kind === "feed") return log.feeds.map((feed) => ({ id: feed.id, item: { kind, at: feed.startedAt, feed } }));
  if (kind === "diaper") return log.diapers.map((diaper) => ({ id: diaper.id, item: { kind, at: diaper.at, diaper } }));
  if (kind === "sleep") return log.sleeps.map((sleep) => ({ id: sleep.id, item: { kind, at: sleep.startedAt, sleep } }));
  return log.tummies.map((tummy) => ({ id: tummy.id, item: { kind, at: tummy.startedAt, tummy } }));
}

/** Every entry of one kind, newest first. */
export function buildTimeline(log: ActivityLog, kind: ActivityItem["kind"]): TimelineRow[] {
  const items = itemsOf(log, kind);
  items.sort((a, b) => (a.item.at === b.item.at ? (a.id < b.id ? 1 : -1) : a.item.at < b.item.at ? 1 : -1));
  let newer: TimelineRow | null = null;
  return items.map(({ id, item }) => {
    const day = localDateKey(item.at);
    const gapMs = newer ? Date.parse(newer.item.at) - Date.parse(item.at) : null;
    newer = { id, item, day, opensDay: newer?.day !== day, gapMs };
    return newer;
  });
}

/**
 * How long it has been since the newest entry of its kind: from the start of a feed, from a
 * change, from waking up, or from the end of tummy time. Null while it is still running. `stale`
 * means that anything but a feed was probably not logged, so the time should not be shown.
 */
export function sinceLast(item: ActivityItem, nowMs: number): { ms: number; stale: boolean } | null {
  if (item.kind === "feed") {
    return item.feed.endedAt == null ? null : { ms: elapsed(item.at, nowMs), stale: false };
  }
  if (item.kind === "diaper") {
    const ms = elapsed(item.at, nowMs);
    return { ms, stale: isOverLimit("changeGap", ms) };
  }
  if (item.kind === "tummy") {
    if (item.tummy.endedAt == null) return null;
    const ms = elapsed(item.tummy.endedAt, nowMs);
    return { ms, stale: isOverLimit("tummyGap", ms) };
  }
  if (item.sleep.endedAt == null) return null;
  const ms = elapsed(item.sleep.endedAt, nowMs);
  return { ms, stale: isOverLimit("awake", ms) };
}

function elapsed(fromIso: string, nowMs: number): number {
  return Math.max(0, nowMs - Date.parse(fromIso));
}

import { stopFeed } from "@/domain/feeds";
import type { Feed, Sleep, TummyTime } from "@/domain/types";
import type { SessionWrite } from "@/data/repository";

type Timer = Extract<SessionWrite, { kind: "feed" | "sleep" | "tummy" }>;

/**
 * Only one timer runs at a time, but two caregivers can each start one offline.
 *
 * The timer that started last stays open. Every other one ends when the next one started,
 * never "now", so it does not gain time nobody recorded. The answer depends only on the
 * rows, so each phone that has them reaches the same one.
 */
export function closeOlderTimers(
  feeds: readonly Feed[],
  sleeps: readonly Sleep[],
  tummies: readonly TummyTime[],
  nowIso: string,
): Timer[] {
  const isOpen = (row: Feed | Sleep) => row.endedAt == null && row.deletedAt == null;
  const open: Timer[] = [
    ...feeds.filter(isOpen).map((row): Timer => ({ kind: "feed", row })),
    ...sleeps.filter(isOpen).map((row): Timer => ({ kind: "sleep", row })),
    ...tummies.filter(isOpen).map((row): Timer => ({ kind: "tummy", row })),
  ].sort((a, b) => a.row.startedAt.localeCompare(b.row.startedAt) || a.row.id.localeCompare(b.row.id));

  return open.slice(0, -1).map((timer, index) => {
    const endedAt = open[index + 1]!.row.startedAt;
    return timer.kind === "feed"
      ? { kind: "feed", row: { ...endFeedAt(timer.row, endedAt), updatedAt: nowIso } }
      : { kind: timer.kind, row: { ...timer.row, endedAt, updatedAt: nowIso } };
  });
}

/** A latch that began after the feed ended did not happen in that feed. */
function endFeedAt(feed: Feed, endedAt: string): Feed {
  if (feed.kind === "bottle") return { ...feed, endedAt };
  const segments = feed.segments
    .filter((segment) => segment.startedAt <= endedAt)
    .map((segment) => (segment.endedAt && segment.endedAt > endedAt ? { ...segment, endedAt } : segment));
  return stopFeed({ ...feed, segments }, endedAt);
}

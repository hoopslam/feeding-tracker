import { nextStamp } from "@/domain/stamp";
import type { BottleContents, Feed, Segment, Side } from "@/domain/types";

export type NewRow = {
  id: string;
  householdId: string;
  babyId: string;
  nowIso: string;
};

const DEFAULT_BOTTLE_ML = 90;

export function startBreastFeed(input: NewRow & { side: Side }): Feed {
  return {
    ...blankFeed(input),
    kind: "breast",
    segments: [{ side: input.side, startedAt: input.nowIso, endedAt: null }],
  };
}

export function startBottleFeed(input: NewRow & { ml: number; contents: BottleContents }): Feed {
  const ml = Math.round(input.ml);
  return {
    ...blankFeed(input),
    kind: "bottle",
    bottleMl: ml > 0 ? ml : DEFAULT_BOTTLE_ML,
    bottleContents: input.contents,
  };
}

function blankFeed(input: NewRow): Feed {
  return {
    id: input.id,
    householdId: input.householdId,
    babyId: input.babyId,
    kind: "breast",
    startedAt: input.nowIso,
    endedAt: null,
    segments: [],
    bottleMl: null,
    bottleContents: null,
    note: null,
    createdAt: input.nowIso,
    updatedAt: input.nowIso,
    deletedAt: null,
  };
}

export function isPaused(feed: Feed): boolean {
  return feed.kind === "breast" && feed.endedAt == null && feed.segments.every((segment) => segment.endedAt != null);
}

export function pauseFeed(feed: Feed, nowIso: string): Feed {
  if (feed.kind !== "breast" || feed.endedAt != null || isPaused(feed)) return feed;
  return { ...feed, segments: closeOpenSegment(feed.segments, nowIso), updatedAt: nextStamp(feed.updatedAt, nowIso) };
}

export function resumeFeed(feed: Feed, side: Side, nowIso: string): Feed {
  if (!isPaused(feed)) return feed;
  return {
    ...feed,
    segments: [...feed.segments, { side, startedAt: nowIso, endedAt: null }],
    updatedAt: nextStamp(feed.updatedAt, nowIso),
  };
}

/** Ends a running breastfeed. A paused one ends when it was paused, not now. */
export function stopFeed(feed: Feed, nowIso: string): Feed {
  if (feed.endedAt != null || feed.kind !== "breast") return feed;
  const segments = closeOpenSegment(feed.segments, nowIso);
  const endedAt = segments[segments.length - 1]?.endedAt ?? endNotBefore(feed.startedAt, nowIso);
  return { ...feed, segments, endedAt, updatedAt: nextStamp(feed.updatedAt, nowIso) };
}

function closeOpenSegment(segments: readonly Segment[], nowIso: string): Segment[] {
  return segments.map((segment) =>
    segment.endedAt == null ? { ...segment, endedAt: endNotBefore(segment.startedAt, nowIso) } : segment,
  );
}

/** `nowIso`, or the start when the phone clock has moved behind it. An end never precedes its start. */
export function endNotBefore(startedAt: string, nowIso: string): string {
  return Date.parse(nowIso) < Date.parse(startedAt) ? startedAt : nowIso;
}

function segmentDurationMs(segment: Segment, nowMs: number): number {
  const end = segment.endedAt ? Date.parse(segment.endedAt) : nowMs;
  return Math.max(0, end - Date.parse(segment.startedAt));
}

export function sideTotalsMs(feed: Feed, nowMs: number): Record<Side, number> {
  const totals = { left: 0, right: 0 };
  for (const segment of feed.segments) totals[segment.side] += segmentDurationMs(segment, nowMs);
  return totals;
}

/** Nursing time only. Pauses are the gaps between segments, so they are not counted. */
export function breastElapsedMs(feed: Feed, nowMs: number): number {
  const totals = sideTotalsMs(feed, nowMs);
  return totals.left + totals.right;
}

export function endingSide(feed: Feed): Side | null {
  return feed.segments[feed.segments.length - 1]?.side ?? null;
}

export function otherSide(side: Side): Side {
  return side === "left" ? "right" : "left";
}

/**
 * Opposite of the side the latest completed breastfeed ended on.
 * A running timer and a bottle do not choose the next side.
 */
export function suggestedNextSide(feeds: readonly Feed[]): Side | null {
  const last = latestEnded(feeds.filter((feed) => feed.kind === "breast"));
  const side = last ? endingSide(last) : null;
  return side ? otherSide(side) : null;
}

/** Amount and contents of the latest finished bottle. 90 ml of formula when there is none. */
export function latestBottleDefaults(feeds: readonly Feed[]): { ml: number; contents: BottleContents } {
  const last = latestEnded(feeds.filter((feed) => feed.kind === "bottle" && (feed.bottleMl ?? 0) > 0));
  return { ml: last?.bottleMl ?? DEFAULT_BOTTLE_ML, contents: last?.bottleContents ?? "formula" };
}

function latestEnded(feeds: readonly Feed[]): Feed | null {
  let latest: Feed | null = null;
  for (const feed of feeds) {
    if (feed.deletedAt != null || feed.endedAt == null) continue;
    if (!latest?.endedAt || feed.endedAt > latest.endedAt || (feed.endedAt === latest.endedAt && feed.id > latest.id)) {
      latest = feed;
    }
  }
  return latest;
}

/** Null when no length was recorded: older builds stored a bottle as one instant. */
export function bottleDurationMs(feed: Feed, nowMs: number): number | null {
  const end = feed.endedAt == null ? nowMs : Date.parse(feed.endedAt);
  const duration = end - Date.parse(feed.startedAt);
  if (feed.endedAt == null) return Math.max(0, duration);
  return duration > 0 ? duration : null;
}

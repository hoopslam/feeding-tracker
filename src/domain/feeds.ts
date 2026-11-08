import { localDateKey } from "@/domain/dates";
import type { BottleContents, Feed, Segment, Side } from "@/domain/types";

export type NewFeedIds = {
  id: string;
  householdId: string;
  babyId: string;
  nowIso: string;
};

export function startBreastFeed(input: NewFeedIds & { side: Side }): Feed {
  const segment: Segment = {
    side: input.side,
    startedAt: input.nowIso,
    endedAt: null,
  };
  return {
    id: input.id,
    householdId: input.householdId,
    babyId: input.babyId,
    kind: "breast",
    startedAt: input.nowIso,
    endedAt: null,
    segments: [segment],
    bottleMl: null,
    bottleContents: null,
    note: null,
    createdAt: input.nowIso,
    updatedAt: input.nowIso,
    deletedAt: null,
  };
}

function cloneSegments(feed: Feed): Segment[] {
  return feed.segments.map((segment) => ({ ...segment }));
}

export function isBreastOpen(feed: Feed): boolean {
  return feed.kind === "breast" && feed.endedAt == null && feed.deletedAt == null;
}

export function isPaused(feed: Feed): boolean {
  return isBreastOpen(feed) && feed.segments.every((segment) => segment.endedAt != null);
}

export function switchSide(feed: Feed, nowIso: string): Feed {
  if (!isBreastOpen(feed) || isPaused(feed)) return feed;
  const segments = cloneSegments(feed);
  const openIndex = segments.findIndex((segment) => segment.endedAt == null);
  const current = segments[openIndex];
  if (!current) return feed;
  if (Date.parse(nowIso) < Date.parse(current.startedAt)) return feed;
  const nextSide: Side = current.side === "left" ? "right" : "left";
  segments[openIndex] = { ...current, endedAt: nowIso };
  segments.push({ side: nextSide, startedAt: nowIso, endedAt: null });
  return { ...feed, segments, updatedAt: nowIso };
}

export function pauseFeed(feed: Feed, nowIso: string): Feed {
  if (!isBreastOpen(feed) || isPaused(feed)) return feed;
  const segments = cloneSegments(feed);
  const openIndex = segments.findIndex((segment) => segment.endedAt == null);
  const current = segments[openIndex];
  if (!current) return feed;
  if (Date.parse(nowIso) < Date.parse(current.startedAt)) return feed;
  segments[openIndex] = { ...current, endedAt: nowIso };
  return { ...feed, segments, updatedAt: nowIso };
}

export function resumeFeed(feed: Feed, side: Side, nowIso: string): Feed {
  if (!isPaused(feed)) return feed;
  const segments = cloneSegments(feed);
  segments.push({ side, startedAt: nowIso, endedAt: null });
  return { ...feed, segments, updatedAt: nowIso };
}

export function stopFeed(feed: Feed, nowIso: string): Feed {
  if (feed.endedAt != null || feed.kind !== "breast") return feed;
  const segments = cloneSegments(feed);
  const openIndex = segments.findIndex((segment) => segment.endedAt == null);
  let endedAt = nowIso;
  if (openIndex >= 0) {
    const current = segments[openIndex];
    if (current) segments[openIndex] = { ...current, endedAt: nowIso };
  } else {
    const last = segments[segments.length - 1];
    endedAt = last?.endedAt ?? nowIso;
  }
  return { ...feed, segments, endedAt, updatedAt: nowIso };
}

/**
 * Move the open segment's start. The running total changes because elapsed
 * time is always `now − startedAt`, not a tick count.
 */
export function nudgeOpenSegment(feed: Feed, deltaMinutes: number, nowIso: string): Feed {
  if (!isBreastOpen(feed)) return feed;
  const segments = cloneSegments(feed);
  const openIndex = segments.findIndex((segment) => segment.endedAt == null);
  const open = segments[openIndex];
  if (!open) return feed;
  const nextStartMs = Date.parse(open.startedAt) + deltaMinutes * 60_000;
  if (nextStartMs > Date.parse(nowIso)) return feed;
  if (openIndex > 0) {
    const previous = segments[openIndex - 1];
    const previousEnd = previous?.endedAt ? Date.parse(previous.endedAt) : nextStartMs;
    if (nextStartMs < previousEnd) return feed;
  }
  const startedAt = new Date(nextStartMs).toISOString();
  segments[openIndex] = { ...open, startedAt };
  return {
    ...feed,
    segments,
    startedAt: openIndex === 0 ? startedAt : feed.startedAt,
    updatedAt: nowIso,
  };
}

/**
 * Set the open segment's start to an exact instant.
 * Rejects a start after `nowIso`, or one that overlaps the previous segment.
 */
export function setOpenSegmentStart(feed: Feed, startedAtIso: string, nowIso: string): Feed {
  if (!isBreastOpen(feed)) return feed;
  const nextStartMs = Date.parse(startedAtIso);
  const nowMs = Date.parse(nowIso);
  if (!Number.isFinite(nextStartMs) || !Number.isFinite(nowMs)) return feed;
  if (nextStartMs > nowMs) return feed;
  const segments = cloneSegments(feed);
  const openIndex = segments.findIndex((segment) => segment.endedAt == null);
  const open = segments[openIndex];
  if (!open) return feed;
  if (openIndex > 0) {
    const previous = segments[openIndex - 1];
    const previousEnd = previous?.endedAt ? Date.parse(previous.endedAt) : nextStartMs;
    if (nextStartMs < previousEnd) return feed;
  }
  const startedAt = new Date(nextStartMs).toISOString();
  if (startedAt === open.startedAt) return feed;
  segments[openIndex] = { ...open, startedAt };
  return {
    ...feed,
    segments,
    startedAt: openIndex === 0 ? startedAt : feed.startedAt,
    updatedAt: nowIso,
  };
}

export function segmentDurationMs(segment: Segment, nowMs: number): number {
  const start = Date.parse(segment.startedAt);
  const end = segment.endedAt ? Date.parse(segment.endedAt) : nowMs;
  return Math.max(0, end - start);
}

export function sideTotalsMs(feed: Feed, nowMs: number): { left: number; right: number } {
  let left = 0;
  let right = 0;
  for (const segment of feed.segments) {
    const duration = segmentDurationMs(segment, nowMs);
    if (segment.side === "left") left += duration;
    else right += duration;
  }
  return { left, right };
}

/** Nursing time only. Paused gaps are closed segments and are not included. */
export function breastElapsedMs(feed: Feed, nowMs: number): number {
  const totals = sideTotalsMs(feed, nowMs);
  return totals.left + totals.right;
}

export function endingSide(feed: Feed): Side | null {
  if (feed.kind !== "breast" || feed.segments.length === 0) return null;
  return feed.segments[feed.segments.length - 1]?.side ?? null;
}

/** The other breast. A bottle has no side, so it does not suggest one. */
export function nextSideAfter(side: Side | null): Side | null {
  if (side === "left") return "right";
  if (side === "right") return "left";
  return null;
}

/**
 * Opposite of the side the latest completed breastfeed ended on.
 * An open timer and a bottle do not choose the next side.
 */
export function suggestedNextSide(feeds: readonly Feed[]): Side | null {
  const breast = feeds
    .filter((feed) => feed.deletedAt == null && feed.kind === "breast" && feed.endedAt != null)
    .sort((a, b) => {
      const byEnd = (b.endedAt ?? "").localeCompare(a.endedAt ?? "");
      if (byEnd !== 0) return byEnd;
      return b.id.localeCompare(a.id);
    });
  return nextSideAfter(breast[0] ? endingSide(breast[0]) : null);
}

export function openBottle(feeds: readonly Feed[]): Feed | null {
  const open = feeds.filter((feed) => feed.deletedAt == null && feed.kind === "bottle" && feed.endedAt == null);
  open.sort((a, b) => b.startedAt.localeCompare(a.startedAt) || b.id.localeCompare(a.id));
  return open[0] ?? null;
}

/** Most recent completed bottle for this baby. 90 ml formula when none exists. */
export function latestBottleDefaults(feeds: readonly Feed[]): { ml: number; contents: BottleContents } {
  const done = feeds.filter(
    (feed) => feed.deletedAt == null && feed.kind === "bottle" && feed.endedAt != null && (feed.bottleMl ?? 0) > 0,
  );
  done.sort((a, b) => (b.endedAt ?? "").localeCompare(a.endedAt ?? "") || b.id.localeCompare(a.id));
  const last = done[0];
  const contents = last?.bottleContents === "breast_milk" || last?.bottleContents === "formula" ? last.bottleContents : "formula";
  return { ml: last?.bottleMl && last.bottleMl > 0 ? last.bottleMl : 90, contents };
}

/** A bottle session started now. It stays open until the editor saves an end time. */
export function startBottleFeed(input: NewFeedIds & { ml: number; contents: BottleContents }): Feed {
  const ml = Math.round(input.ml);
  return {
    id: input.id,
    householdId: input.householdId,
    babyId: input.babyId,
    kind: "bottle",
    startedAt: input.nowIso,
    endedAt: null,
    segments: [],
    bottleMl: ml > 0 ? ml : 90,
    bottleContents: input.contents,
    note: null,
    createdAt: input.nowIso,
    updatedAt: input.nowIso,
    deletedAt: null,
  };
}

/** Live elapsed while open. A stored end equal to the start is a legacy point with no duration. */
export function bottleDurationMs(feed: Feed, nowMs: number): number | null {
  if (feed.kind !== "bottle" || feed.deletedAt != null) return null;
  const start = Date.parse(feed.startedAt);
  if (!Number.isFinite(start)) return null;
  if (feed.endedAt == null) {
    const elapsed = nowMs - start;
    return elapsed >= 0 ? elapsed : null;
  }
  if (feed.endedAt === feed.startedAt) return null;
  const end = Date.parse(feed.endedAt);
  if (!Number.isFinite(end) || end <= start) return null;
  return end - start;
}

export function activeFeed(feeds: readonly Feed[]): Feed | null {
  const open = feeds.filter((feed) => isBreastOpen(feed));
  open.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return open[0] ?? null;
}

export function lastCompletedFeed(feeds: readonly Feed[]): Feed | null {
  const done = feeds.filter((feed) => feed.endedAt != null && feed.deletedAt == null);
  done.sort((a, b) => (b.endedAt ?? "").localeCompare(a.endedAt ?? ""));
  return done[0] ?? null;
}

export function buildBottleFeed(
  input: NewFeedIds & {
    ml: number;
    contents: BottleContents;
    atIso: string;
    /** Omit to keep the old point-in-time save. Null leaves the session open. */
    endIso?: string | null;
    note: string | null;
    createdAt?: string;
  },
): Feed {
  if (!(input.ml > 0)) throw new Error("bottle amount must be positive");
  const createdAt = input.createdAt ?? input.nowIso;
  const endedAt = input.endIso === undefined ? input.atIso : input.endIso;
  if (endedAt && Date.parse(endedAt) < Date.parse(input.atIso)) throw new Error("bottle end");
  return {
    id: input.id,
    householdId: input.householdId,
    babyId: input.babyId,
    kind: "bottle",
    startedAt: input.atIso,
    endedAt,
    segments: [],
    bottleMl: Math.round(input.ml),
    bottleContents: input.contents,
    note: input.note,
    createdAt,
    updatedAt: input.nowIso,
    deletedAt: null,
  };
}

export function buildPastBreastFeed(
  input: NewFeedIds & {
    startIso: string;
    leftMinutes: number;
    rightMinutes: number;
    firstSide: Side;
    note: string | null;
    createdAt?: string;
  },
): Feed {
  const order: Side[] = input.firstSide === "left" ? ["left", "right"] : ["right", "left"];
  const minutes: Record<Side, number> = {
    left: input.leftMinutes,
    right: input.rightMinutes,
  };
  let cursor = Date.parse(input.startIso);
  const segments: Segment[] = [];
  for (const side of order) {
    const span = minutes[side];
    if (!(span > 0)) continue;
    const end = cursor + span * 60_000;
    segments.push({
      side,
      startedAt: new Date(cursor).toISOString(),
      endedAt: new Date(end).toISOString(),
    });
    cursor = end;
  }
  const first = segments[0];
  const last = segments[segments.length - 1];
  if (!first || !last?.endedAt) throw new Error("a breastfeed needs minutes on at least one side");
  return {
    id: input.id,
    householdId: input.householdId,
    babyId: input.babyId,
    kind: "breast",
    startedAt: first.startedAt,
    endedAt: last.endedAt,
    segments,
    bottleMl: null,
    bottleContents: null,
    note: input.note,
    createdAt: input.createdAt ?? input.nowIso,
    updatedAt: input.nowIso,
    deletedAt: null,
  };
}

export type FeedSummary = {
  feedCount: number;
  bottleMl: number;
  breastMinutes: number;
  leftMinutes: number;
  rightMinutes: number;
  /** Mean gap between consecutive start times. Null when there are fewer than two feeds. */
  averageIntervalMinutes: number | null;
};

export function summarizeFeeds(feeds: readonly Feed[], nowMs: number): FeedSummary {
  let bottleMl = 0;
  let leftMs = 0;
  let rightMs = 0;
  for (const feed of feeds) {
    if (feed.kind === "bottle" && feed.bottleMl) bottleMl += feed.bottleMl;
    if (feed.kind === "breast") {
      const totals = sideTotalsMs(feed, nowMs);
      leftMs += totals.left;
      rightMs += totals.right;
    }
  }
  const chronological = [...feeds].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
  let averageIntervalMinutes: number | null = null;
  if (chronological.length >= 2) {
    let gapSum = 0;
    for (let index = 1; index < chronological.length; index += 1) {
      const previous = chronological[index - 1];
      const current = chronological[index];
      if (!previous || !current) continue;
      gapSum += Date.parse(current.startedAt) - Date.parse(previous.startedAt);
    }
    averageIntervalMinutes = gapSum / (chronological.length - 1) / 60_000;
  }
  return {
    feedCount: feeds.length,
    bottleMl,
    breastMinutes: (leftMs + rightMs) / 60_000,
    leftMinutes: leftMs / 60_000,
    rightMinutes: rightMs / 60_000,
    averageIntervalMinutes,
  };
}

export function feedsOnDate(feeds: readonly Feed[], date: string): Feed[] {
  return feeds.filter((feed) => localDateKey(feed.startedAt) === date);
}

export type DayGroup = {
  date: string;
  feeds: Feed[];
  summary: FeedSummary;
};

export function groupFeedsByDay(feeds: readonly Feed[], nowMs: number): DayGroup[] {
  const map = new Map<string, Feed[]>();
  for (const feed of feeds) {
    const key = localDateKey(feed.startedAt);
    const list = map.get(key);
    if (list) list.push(feed);
    else map.set(key, [feed]);
  }
  return [...map.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, dayFeeds]) => ({
      date,
      feeds: [...dayFeeds].sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
      summary: summarizeFeeds(dayFeeds, nowMs),
    }));
}

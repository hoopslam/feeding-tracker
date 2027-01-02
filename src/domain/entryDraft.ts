import { isoToLocalParts, localDateTimeToIso, pickedStartIso } from "@/domain/dates";
import { latestBottleDefaults, otherSide, sideTotalsMs } from "@/domain/feeds";
import { moveSessionStart } from "@/domain/session";
import { TUMMY_LIMIT_MINUTES } from "@/domain/limits";
import { nextStamp } from "@/domain/stamp";
import type { BottleContents, Diaper, DiaperKind, Feed, FeedKind, PoopColor, Segment, Side, Sleep, TummyTime } from "@/domain/types";

/**
 * Form state for the feed, sleep, and change editors, and the rules that turn it into a row.
 * Pickers only hold minutes, so a time the parent did not touch keeps its stored seconds,
 * and a feed keeps its recorded pauses unless the minutes themselves are edited.
 * Only a time that was picked is checked against the clock: the other phone's may run ahead.
 */

/** Each error is also the message key the editors show. */
export type DraftError = "invalidDate" | "futureDate" | "endsInFuture" | "endBeforeStart" | "invalidMl" | "invalidDuration" | "invalidTummyMinutes" | "invalidStart";

export type DraftResult<T> = { row: T; error: null } | { row: null; error: DraftError };

type Parts = { date: string; time: string };

export type FeedDraft = {
  kind: FeedKind;
  start: Parts;
  /** Bottles only. Null for a bottle whose length was never recorded. */
  end: Parts | null;
  /** Kept from the saved feed. The form does not show it. */
  firstSide: Side;
  leftMin: string;
  rightMin: string;
  ml: string;
  contents: BottleContents;
  note: string;
};

export type SleepDraft = { start: Parts; end: Parts };

export type TummyDraft = { start: Parts; minutes: string; note: string };

export type DiaperDraft = { kind: DiaperKind; at: Parts; color: PoopColor | null; note: string };

const MAX_SIDE_MINUTES = 240;
const MAX_BOTTLE_ML = 500;

export function parseBottleMl(text: string): number | null {
  const ml = Math.round(Number(text));
  return text.trim() !== "" && ml >= 1 && ml <= MAX_BOTTLE_ML ? ml : null;
}

export function feedDraft(feed: Feed): FeedDraft {
  const totals = sideTotalsMs(feed, Date.parse(feed.endedAt ?? feed.startedAt));
  const minutes = (ms: number) => (ms > 0 ? String(Math.max(1, Math.round(ms / 60_000))) : "");
  const recordedEnd = feed.endedAt && feed.endedAt !== feed.startedAt ? isoToLocalParts(feed.endedAt) : null;
  return {
    kind: feed.kind,
    start: isoToLocalParts(feed.startedAt),
    end: recordedEnd,
    firstSide: feed.segments[0]?.side ?? "left",
    leftMin: minutes(totals.left),
    rightMin: minutes(totals.right),
    ml: feed.bottleMl ? String(feed.bottleMl) : "",
    contents: feed.bottleContents ?? "formula",
    note: feed.note ?? "",
  };
}

/** Applies a draft to the saved feed. `blank` marks a feed that has never been saved. */
export function applyFeedDraft(feed: Feed, draft: FeedDraft, nowIso: string, blank = false): DraftResult<Feed> {
  const saved = feedDraft(feed);
  const kept = !blank && draft.kind === feed.kind;
  const startedAt = resolve(draft.start, kept ? saved.start : null, feed.startedAt);
  if (!startedAt) return fail("invalidDate");
  if (startedAt !== feed.startedAt && isAfter(startedAt, nowIso)) return fail("futureDate");
  const row: Feed = {
    ...feed,
    kind: draft.kind,
    startedAt,
    note: draft.note.trim() || null,
    updatedAt: blank ? nowIso : nextStamp(feed.updatedAt, nowIso),
  };

  if (draft.kind === "bottle") {
    const ml = parseBottleMl(draft.ml);
    if (ml == null) return fail("invalidMl");
    const wasEnd = kept && feed.endedAt ? feed.endedAt : null;
    const pickedEnd = draft.end ? resolve(draft.end, saved.end, wasEnd) : startedAt;
    if (!pickedEnd) return fail("invalidDate");
    const endedAt = sameMinuteEnd(startedAt, pickedEnd);
    if (isAfter(startedAt, endedAt)) return fail("endBeforeStart");
    if (endedAt !== feed.endedAt && isAfter(endedAt, nowIso)) return fail("endsInFuture");
    return ok({ ...row, endedAt, segments: [], bottleMl: ml, bottleContents: draft.contents });
  }

  const sameMinutes =
    kept &&
    draft.firstSide === saved.firstSide &&
    draft.leftMin === saved.leftMin &&
    draft.rightMin === saved.rightMin;
  const segments = sameMinutes
    ? shiftSegments(feed.segments, Date.parse(startedAt) - Date.parse(feed.startedAt))
    : buildSegments(startedAt, draft);
  const endedAt = segments?.[segments.length - 1]?.endedAt;
  if (!segments || !endedAt) return fail("invalidDuration");
  if (endedAt !== feed.endedAt && isAfter(endedAt, nowIso)) return fail("endsInFuture");
  return ok({ ...row, endedAt, segments, bottleMl: null, bottleContents: null });
}

/** A feed whose timer runs: its start, bottle, and note can change, and the timer goes on. */
export function applyRunningFeedDraft(feed: Feed, draft: FeedDraft, nowIso: string): DraftResult<Feed> {
  const startedAt = runningStart(draft.start, feed.startedAt, nowIso);
  const moved = startedAt == null ? null : moveSessionStart({ kind: "feed", row: feed }, startedAt, nowIso);
  if (moved?.kind !== "feed") return fail("invalidStart");
  const row = { ...moved.row, note: draft.note.trim() || null };
  if (feed.kind !== "bottle") return ok(row);
  const bottleMl = parseBottleMl(draft.ml);
  return bottleMl == null ? fail("invalidMl") : ok({ ...row, bottleMl, bottleContents: draft.contents });
}

/** A sleep whose timer runs has only a start. */
export function applyRunningSleepDraft(sleep: Sleep, draft: SleepDraft, nowIso: string): DraftResult<Sleep> {
  const startedAt = runningStart(draft.start, sleep.startedAt, nowIso);
  const moved = startedAt == null ? null : moveSessionStart({ kind: "sleep", row: sleep }, startedAt, nowIso);
  return moved?.kind === "sleep" ? ok(moved.row) : fail("invalidStart");
}

/** Tummy time whose timer runs: its start and note can change, and the timer goes on. */
export function applyRunningTummyDraft(tummy: TummyTime, draft: TummyDraft, nowIso: string): DraftResult<TummyTime> {
  const startedAt = runningStart(draft.start, tummy.startedAt, nowIso);
  const moved = startedAt == null ? null : moveSessionStart({ kind: "tummy", row: tummy }, startedAt, nowIso);
  return moved?.kind === "tummy" ? ok({ ...moved.row, note: draft.note.trim() || null }) : fail("invalidStart");
}

/** The stored start when it was not touched, so it keeps its seconds. Null when unreadable. */
function runningStart(picked: Parts, stored: string, nowIso: string): string | null {
  const saved = isoToLocalParts(stored);
  if (picked.date === saved.date && picked.time === saved.time) return stored;
  try {
    return pickedStartIso(picked.date, picked.time, nowIso);
  } catch {
    return null;
  }
}

export function sleepDraft(sleep: Sleep): SleepDraft {
  return { start: isoToLocalParts(sleep.startedAt), end: isoToLocalParts(sleep.endedAt ?? sleep.startedAt) };
}

export function applySleepDraft(sleep: Sleep, draft: SleepDraft, nowIso: string): DraftResult<Sleep> {
  const saved = sleepDraft(sleep);
  const startedAt = resolve(draft.start, saved.start, sleep.startedAt);
  const pickedEnd = resolve(draft.end, saved.end, sleep.endedAt);
  if (!startedAt || !pickedEnd) return fail("invalidDate");
  const endedAt = sameMinuteEnd(startedAt, pickedEnd);
  if (startedAt !== sleep.startedAt && isAfter(startedAt, nowIso)) return fail("futureDate");
  if (isAfter(startedAt, endedAt)) return fail("endBeforeStart");
  if (endedAt !== sleep.endedAt && isAfter(endedAt, nowIso)) return fail("endsInFuture");
  return ok({ ...sleep, startedAt, endedAt, updatedAt: nextStamp(sleep.updatedAt, nowIso) });
}

export function tummyDraft(tummy: TummyTime): TummyDraft {
  const ms = Date.parse(tummy.endedAt ?? tummy.startedAt) - Date.parse(tummy.startedAt);
  return {
    start: isoToLocalParts(tummy.startedAt),
    minutes: String(Math.max(1, Math.round(ms / 60_000))),
    note: tummy.note ?? "",
  };
}

/** Moving the start keeps the length, to the second. Only new minutes change it. */
export function applyTummyDraft(tummy: TummyTime, draft: TummyDraft, nowIso: string): DraftResult<TummyTime> {
  const saved = tummyDraft(tummy);
  const startedAt = resolve(draft.start, saved.start, tummy.startedAt);
  if (!startedAt) return fail("invalidDate");
  if (startedAt !== tummy.startedAt && isAfter(startedAt, nowIso)) return fail("futureDate");
  let lengthMs = Date.parse(tummy.endedAt ?? tummy.startedAt) - Date.parse(tummy.startedAt);
  if (draft.minutes !== saved.minutes) {
    const minutes = Number(draft.minutes);
    if (!(minutes >= 1 && minutes <= TUMMY_LIMIT_MINUTES)) return fail("invalidTummyMinutes");
    lengthMs = minutes * 60_000;
  }
  const endedAt = new Date(Date.parse(startedAt) + lengthMs).toISOString();
  if (endedAt !== tummy.endedAt && isAfter(endedAt, nowIso)) return fail("endsInFuture");
  return ok({ ...tummy, startedAt, endedAt, note: draft.note.trim() || null, updatedAt: nextStamp(tummy.updatedAt, nowIso) });
}

export function diaperDraft(diaper: Diaper): DiaperDraft {
  return { kind: diaper.kind, at: isoToLocalParts(diaper.at), color: diaper.poopColor, note: diaper.note ?? "" };
}

export function applyDiaperDraft(diaper: Diaper, draft: DiaperDraft, nowIso: string): DraftResult<Diaper> {
  const at = resolve(draft.at, diaperDraft(diaper).at, diaper.at);
  if (!at) return fail("invalidDate");
  if (at !== diaper.at && isAfter(at, nowIso)) return fail("futureDate");
  return ok({
    ...diaper,
    kind: draft.kind,
    at,
    poopColor: draft.kind === "pee" ? null : draft.color,
    note: draft.note.trim() || null,
    updatedAt: nextStamp(diaper.updatedAt, nowIso),
  });
}

/** A new, unsaved feed for the form that adds one, with the last bottle's amount filled in. */
export function pastFeedDraft(feeds: readonly Feed[], nowIso: string): FeedDraft {
  const defaults = latestBottleDefaults(feeds);
  const now = isoToLocalParts(nowIso);
  return {
    kind: "breast",
    start: now,
    end: now,
    firstSide: "left",
    leftMin: "",
    rightMin: "",
    ml: String(defaults.ml),
    contents: defaults.contents,
    note: "",
  };
}

/**
 * A new entry's form for an earlier day. The day is known and the time is not, so it starts
 * empty and has to be picked. A made-up one could be saved by mistake.
 */
export function onEarlierDay<Draft extends object>(draft: Draft, date: string): Draft {
  const blank: Parts = { date, time: "" };
  return {
    ...draft,
    ...("start" in draft ? { start: blank } : {}),
    ...("at" in draft ? { at: blank } : {}),
    // A bottle can do without an end, and offers to add one. A sleep needs it.
    ...("end" in draft ? { end: "ml" in draft ? null : blank } : {}),
  };
}

function ok<T>(row: T): DraftResult<T> {
  return { row, error: null };
}

function fail(error: DraftError): { row: null; error: DraftError } {
  return { row: null, error };
}

function isAfter(left: string, right: string): boolean {
  return Date.parse(left) > Date.parse(right);
}

/** The stored instant when the picker still shows it, otherwise the picked minute. Null when unreadable. */
function resolve(picked: Parts, saved: Parts | null, stored: string | null): string | null {
  if (saved && stored && picked.date === saved.date && picked.time === saved.time) return stored;
  try {
    return localDateTimeToIso(picked.date, picked.time);
  } catch {
    return null;
  }
}

/** A picked end has no seconds, so an end in the start's own minute can read as a few seconds early. */
function sameMinuteEnd(startedAt: string, endedAt: string): string {
  const early = Date.parse(startedAt) - Date.parse(endedAt);
  return early > 0 && early < 60_000 ? startedAt : endedAt;
}

function shiftSegments(segments: readonly Segment[], deltaMs: number): Segment[] {
  if (deltaMs === 0) return [...segments];
  const shift = (iso: string) => new Date(Date.parse(iso) + deltaMs).toISOString();
  return segments.map((segment) => ({
    ...segment,
    startedAt: shift(segment.startedAt),
    endedAt: segment.endedAt && shift(segment.endedAt),
  }));
}

function buildSegments(startIso: string, draft: FeedDraft): Segment[] | null {
  const minutes: Record<Side, number> = { left: Number(draft.leftMin || 0), right: Number(draft.rightMin || 0) };
  const segments: Segment[] = [];
  let cursor = Date.parse(startIso);
  for (const side of [draft.firstSide, otherSide(draft.firstSide)]) {
    const span = minutes[side];
    if (!(span >= 0 && span <= MAX_SIDE_MINUTES)) return null;
    if (span === 0) continue;
    const end = cursor + span * 60_000;
    segments.push({ side, startedAt: new Date(cursor).toISOString(), endedAt: new Date(end).toISOString() });
    cursor = end;
  }
  return segments.length > 0 ? segments : null;
}

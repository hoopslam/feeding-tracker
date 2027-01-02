import { addDays, localDateKey, localDayIsoRange } from "@/domain/dates";
import { sideTotalsMs } from "@/domain/feeds";
import { isOverLimit } from "@/domain/limits";
import type { ActivityLog } from "@/domain/session";
import type { Feed, Sleep, TummyTime } from "@/domain/types";

/**
 * Averages, records, and totals for the Data screen. Days are the phone's local calendar days.
 * A null means there is nothing to show, which is not the same as zero.
 */

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** Switching sides saves two records. Closer together than this, they are one feed. */
const SAME_FEED_MS = 15 * 60_000;
const MIN_COMPLETE_DAYS = 3;

export type WeekStats = {
  feedsPerDay: number | null;
  feedGapMs: number | null;
  /** The longest gap between feed starts that begins between 19:00 and 07:00. */
  nightStretchMs: number | null;
  breastMsPerDay: number | null;
  /** The left side's part of the nursing time, from 0 to 1. */
  leftShare: number | null;
  bottleMlPerDay: number | null;
  /** Formula's part of the bottle ml, from 0 to 1. The rest is breast milk. */
  formulaShare: number | null;
  changesPerDay: number | null;
  changeGapMs: number | null;
  /** Null, like `awakeMsPerDay`, with fewer than three days of complete sleep logging. */
  sleepMsPerDay: number | null;
  awakeMsPerDay: number | null;
  longestSleepMs: number | null;
  awakeGapMs: number | null;
  longestAwakeMs: number | null;
  tummyMsPerDay: number | null;
  tummiesPerDay: number | null;
  /** How long one usually lasts. */
  tummyLengthMs: number | null;
};

type Span = { from: number; to: number };

/** Statistics for the local days `from` to `to`, both included. */
export function weekStats(log: ActivityLog, from: string, to: string, nowMs: number): WeekStats {
  const inRange = (iso: string) => {
    const day = localDateKey(iso);
    return day >= from && day <= to;
  };
  const feeds = log.feeds.filter((feed) => inRange(feed.startedAt));
  const starts = feedStarts(log.feeds);
  const startsInRange = starts.filter((start) => inRange(iso(start)));
  const changes = log.diapers.filter((row) => inRange(row.at));
  const changeTimes = changes.map((row) => Date.parse(row.at)).sort((a, b) => a - b);

  return {
    feedsPerDay: perLoggedDay(startsInRange.map((start) => ({ day: localDateKey(iso(start)), amount: 1 }))),
    feedGapMs: average(gaps(startsInRange).filter((gap) => !isOverLimit("feedGap", gap))),
    nightStretchMs: nightStretch(starts, inRange),
    ...breastStats(feeds, nowMs),
    ...bottleStats(feeds),
    changesPerDay: perLoggedDay(changes.map((row) => ({ day: localDateKey(row.at), amount: 1 }))),
    changeGapMs: average(gaps(changeTimes).filter((gap) => !isOverLimit("changeGap", gap))),
    ...sleepStats(log.sleeps, from, to, nowMs),
    ...tummyStats(log.tummies, from, to, nowMs),
  };
}

export type TodayTotals = {
  feeds: number;
  bottleMl: number;
  wet: number;
  dirty: number;
  /** The last change with stool in it, on any day. */
  lastDirtyAt: string | null;
};

/** What has been logged since midnight. */
export function todayTotals(log: ActivityLog, today: string): TodayTotals {
  const isToday = (at: string) => localDateKey(at) === today;
  const changes = log.diapers.filter((row) => isToday(row.at));
  const dirty = log.diapers.filter((row) => row.kind !== "pee").map((row) => row.at);
  return {
    feeds: feedStarts(log.feeds).filter((start) => isToday(iso(start))).length,
    bottleMl: sum(finishedBottles(log.feeds.filter((feed) => isToday(feed.startedAt))).map((feed) => feed.bottleMl ?? 0)),
    wet: changes.filter((row) => row.kind !== "poop").length,
    dirty: changes.filter((row) => row.kind !== "pee").length,
    lastDirtyAt: dirty.reduce<string | null>((last, at) => (!last || Date.parse(at) > Date.parse(last) ? at : last), null),
  };
}

/** When each feed began, oldest first. Breast records with a short break between them are one feed. */
export function feedStarts(feeds: readonly Feed[]): number[] {
  const starts: number[] = [];
  /** The end of the feed being added to. Null after a bottle or a timer that is still running. */
  let breastEnd: number | null = null;
  for (const feed of [...feeds].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))) {
    const start = Date.parse(feed.startedAt);
    const continues: boolean = feed.kind === "breast" && breastEnd != null && start - breastEnd <= SAME_FEED_MS;
    if (!continues) starts.push(start);
    const end = feed.kind === "breast" && feed.endedAt ? Date.parse(feed.endedAt) : null;
    breastEnd = end != null && continues ? Math.max(end, breastEnd ?? end) : end;
  }
  return starts;
}

function nightStretch(starts: readonly number[], inRange: (at: string) => boolean): number | null {
  const stretches = gaps(starts).filter((gap, index) => {
    const from = new Date(starts[index] ?? 0);
    const hour = from.getHours();
    return (hour >= 19 || hour < 7) && inRange(from.toISOString()) && !isOverLimit("feedGap", gap);
  });
  return longest(stretches);
}

function breastStats(feeds: readonly Feed[], nowMs: number): Pick<WeekStats, "breastMsPerDay" | "leftShare"> {
  const sides = feeds
    .filter((feed) => feed.kind === "breast")
    .map((feed) => ({ day: localDateKey(feed.startedAt), ...sideTotalsMs(feed, nowMs) }));
  const left = sum(sides.map((feed) => feed.left));
  const total = left + sum(sides.map((feed) => feed.right));
  return {
    breastMsPerDay: perLoggedDay(sides.map((feed) => ({ day: feed.day, amount: feed.left + feed.right }))),
    leftShare: total > 0 ? left / total : null,
  };
}

function bottleStats(feeds: readonly Feed[]): Pick<WeekStats, "bottleMlPerDay" | "formulaShare"> {
  const bottles = finishedBottles(feeds);
  const ml = (rows: readonly Feed[]) => sum(rows.map((feed) => feed.bottleMl ?? 0));
  const total = ml(bottles);
  return {
    bottleMlPerDay: perLoggedDay(bottles.map((feed) => ({ day: localDateKey(feed.startedAt), amount: feed.bottleMl ?? 0 }))),
    // Everywhere in the app, a bottle without contents reads as formula.
    formulaShare: total > 0 ? ml(bottles.filter((feed) => feed.bottleContents !== "breast_milk")) / total : null,
  };
}

function finishedBottles(feeds: readonly Feed[]): Feed[] {
  return feeds.filter((feed) => feed.kind === "bottle" && feed.endedAt != null);
}

type SleepStats = Pick<
  WeekStats,
  "sleepMsPerDay" | "awakeMsPerDay" | "longestSleepMs" | "awakeGapMs" | "longestAwakeMs"
>;

function sleepStats(sleeps: readonly Sleep[], from: string, to: string, nowMs: number): SleepStats {
  const days = eachDay(from, to);
  const [first, last] = [days[0], days[days.length - 1]];
  if (!first || !last) {
    return { sleepMsPerDay: null, awakeMsPerDay: null, longestSleepMs: null, awakeGapMs: null, longestAwakeMs: null };
  }
  const spans = sleepSpans(sleeps, nowMs);
  const awake = awakeSpans(spans, nowMs);
  const complete = days
    .map((day) => ({ day, asleep: sum(spans.map((span) => overlap(span, day))) }))
    .filter(({ day, asleep }) => asleep > 0 && !awake.some((span) => isOverLimit("awake", length(span)) && overlap(span, day) > 0))
    .map(({ asleep }) => asleep);
  const enough = complete.length >= MIN_COMPLETE_DAYS;
  const stretches = awake
    // The stretches before the first sleep and after the last one have only one known end.
    .slice(1, -1)
    .filter((span) => span.from >= first.from && span.to <= last.to && !isOverLimit("awake", length(span)))
    .map(length);
  return {
    sleepMsPerDay: enough ? average(complete) : null,
    awakeMsPerDay: enough ? average(complete.map((asleep) => DAY_MS - asleep)) : null,
    longestSleepMs: longest(spans.filter((span) => span.to > first.from && span.from < last.to).map(length)),
    awakeGapMs: average(stretches),
    longestAwakeMs: longest(stretches),
  };
}

function tummyStats(
  tummies: readonly TummyTime[],
  from: string,
  to: string,
  nowMs: number,
): Pick<WeekStats, "tummyMsPerDay" | "tummiesPerDay" | "tummyLengthMs"> {
  const days = [...tummyDays(tummies, nowMs)].filter(([day]) => day >= from && day <= to).map(([, day]) => day);
  const times = sum(days.map((day) => day.times));
  const total = sum(days.map((day) => day.ms));
  return {
    tummyMsPerDay: average(days.map((day) => day.ms)),
    tummiesPerDay: average(days.map((day) => day.times)),
    tummyLengthMs: times > 0 ? total / times : null,
  };
}

/**
 * Time asleep, oldest first, with overlapping records joined. A sleep over the limit is dropped,
 * so the hours it covered become an awake stretch that is over the limit too.
 */
export function sleepSpans(sleeps: readonly Sleep[], nowMs: number): Span[] {
  const joined: Span[] = [];
  for (const span of countedSpans("sleep", sleeps, nowMs)) {
    const before = joined[joined.length - 1];
    if (before && span.from <= before.to) before.to = Math.max(before.to, span.to);
    else joined.push({ ...span });
  }
  return joined;
}

/**
 * Time on the tummy, oldest first. Overlapping records stay apart: two short ones logged one
 * right after the other are two, and the list shows both.
 */
export function tummySpans(tummies: readonly TummyTime[], nowMs: number): Span[] {
  return countedSpans("tummy", tummies, nowMs);
}

/** Without the ones over the limit, which were probably left running. */
function countedSpans(kind: "sleep" | "tummy", rows: readonly Sleep[], nowMs: number): Span[] {
  return rows
    .map((row) => ({ from: Date.parse(row.startedAt), to: row.endedAt ? Date.parse(row.endedAt) : nowMs }))
    .filter((span) => span.to > span.from && !isOverLimit(kind, length(span)))
    .sort((a, b) => a.from - b.from);
}

/** Tummy time per local day, for the days that have any. */
export function tummyDays(tummies: readonly TummyTime[], nowMs: number): Map<string, { ms: number; times: number }> {
  const days = new Map<string, { ms: number; times: number }>();
  for (const span of tummySpans(tummies, nowMs)) {
    for (const day of eachDay(localDateKey(iso(span.from)), localDateKey(iso(span.to)))) {
      const ms = overlap(span, day);
      if (ms === 0) continue;
      const key = localDateKey(iso(day.from));
      const before = days.get(key) ?? { ms: 0, times: 0 };
      days.set(key, { ms: before.ms + ms, times: before.times + 1 });
    }
  }
  return days;
}

/** The time around the sleeps. Nothing is known before the first one, so that stretch has no start. */
function awakeSpans(spans: readonly Span[], nowMs: number): Span[] {
  return Array.from({ length: spans.length + 1 }, (_, index) => ({
    from: spans[index - 1]?.to ?? -Infinity,
    to: spans[index]?.from ?? nowMs,
  }));
}

function eachDay(from: string, to: string): Span[] {
  const days: Span[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) {
    const { startIso, endIso } = localDayIsoRange(day);
    days.push({ from: Date.parse(startIso), to: Date.parse(endIso) });
  }
  return days;
}

const iso = (ms: number) => new Date(ms).toISOString();
const length = (span: Span) => span.to - span.from;
const overlap = (a: Span, b: Span) => Math.max(0, Math.min(a.to, b.to) - Math.max(a.from, b.from));
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const average = (values: readonly number[]) => (values.length > 0 ? sum(values) / values.length : null);
const longest = (values: readonly number[]) => (values.length > 0 ? Math.max(...values) : null);
/** Item `n` is the time from value `n` to the next one. */
const gaps = (times: readonly number[]) => times.slice(1).map((time, index) => time - (times[index] ?? time));

/** The average over days with something logged. Days without are days nobody wrote down. */
function perLoggedDay(entries: readonly { day: string; amount: number }[]): number | null {
  const counted = entries.filter((entry) => entry.amount > 0);
  const days = new Set(counted.map((entry) => entry.day)).size;
  return days > 0 ? sum(counted.map((entry) => entry.amount)) / days : null;
}

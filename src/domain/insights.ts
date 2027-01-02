import { addDays, localDateKey, localDayIsoRange } from "@/domain/dates";
import { sideTotalsMs } from "@/domain/feeds";
import type { ActivityLog } from "@/domain/session";
import { feedStarts, sleepSpans, tummySpans } from "@/domain/stats";

/**
 * What the Data screen picks out of the log: today against a usual day, when the next feed is
 * likely, and a few things worth noticing. Everything is a description of what was logged.
 */

const HOUR_MS = 3_600_000;
const USUAL_DAYS = 7;
const MIN_USUAL_DAYS = 3;

export type Totals = {
  feeds: number;
  bottleMl: number;
  breastMs: number;
  wet: number;
  dirty: number;
  /** Diapers, so one that was both counts once. */
  changes: number;
  sleepMs: number;
  tummyMs: number;
};

type Metric = keyof Totals;
/** Null where too few days were logged to say. */
export type Usual = { [Key in Metric]: number | null };

/** Adds up any stretch of time. The feeds and sleeps are joined once and reused for every stretch. */
function totaller(log: ActivityLog, nowMs: number): (fromMs: number, toMs: number) => Totals {
  const starts = feedStarts(log.feeds);
  const sleeps = sleepSpans(log.sleeps, nowMs);
  const tummies = tummySpans(log.tummies, nowMs);
  const within = (spans: typeof sleeps, fromMs: number, toMs: number) =>
    spans.reduce((sum, span) => sum + Math.max(0, Math.min(span.to, toMs) - Math.max(span.from, fromMs)), 0);
  return (fromMs, toMs) => {
    const inside = (iso: string) => {
      const ms = Date.parse(iso);
      return ms >= fromMs && ms < toMs;
    };
    const total: Totals = { feeds: 0, bottleMl: 0, breastMs: 0, wet: 0, dirty: 0, changes: 0, sleepMs: 0, tummyMs: 0 };
    total.feeds = starts.filter((start) => start >= fromMs && start < toMs).length;
    for (const feed of log.feeds) {
      if (!inside(feed.startedAt)) continue;
      if (feed.kind === "bottle") total.bottleMl += feed.endedAt ? (feed.bottleMl ?? 0) : 0;
      else {
        const sides = sideTotalsMs(feed, nowMs);
        total.breastMs += sides.left + sides.right;
      }
    }
    for (const row of log.diapers) {
      if (!inside(row.at)) continue;
      total.changes += 1;
      if (row.kind !== "poop") total.wet += 1;
      if (row.kind !== "pee") total.dirty += 1;
    }
    total.sleepMs = within(sleeps, fromMs, toMs);
    total.tummyMs = within(tummies, fromMs, toMs);
    return total;
  };
}

/** Everything logged on one local day. */
export function dayTotals(log: ActivityLog, day: string, nowMs: number): Totals {
  const { from, to } = dayRange(day);
  return totaller(log, nowMs)(from, to);
}

/**
 * Today so far, and what the seven days before had reached by this time of day. A whole day's
 * average would make every morning look low. Days without an entry of a kind do not count for it.
 */
export function todayAndUsual(log: ActivityLog, nowMs: number, birthDate: string): { today: Totals; usual: Usual } {
  const totals = totaller(log, nowMs);
  const today = localDateKey(new Date(nowMs).toISOString());
  const clock = new Date(nowMs);
  const before = Array.from({ length: USUAL_DAYS }, (_, index) => addDays(today, -1 - index))
    .filter((day) => day >= birthDate)
    .map((day) => {
      const { from, to } = dayRange(day);
      const sameTime = new Date(from);
      sameTime.setHours(clock.getHours(), clock.getMinutes());
      return { all: totals(from, to), soFar: totals(from, sameTime.getTime()) };
    });
  const usual = (metric: Metric) => {
    const days = before.filter((day) => day.all[metric] > 0);
    if (days.length < MIN_USUAL_DAYS) return null;
    return days.reduce((sum, day) => sum + day.soFar[metric], 0) / days.length;
  };
  return {
    today: totals(dayRange(today).from, nowMs + 1),
    usual: {
      feeds: usual("feeds"),
      bottleMl: usual("bottleMl"),
      breastMs: usual("breastMs"),
      wet: usual("wet"),
      dirty: usual("dirty"),
      changes: usual("changes"),
      sleepMs: usual("sleepMs"),
      tummyMs: usual("tummyMs"),
    },
  };
}

/** The last feed's start plus the usual gap. Null without either, or while a feed is running. */
export function nextFeed(log: ActivityLog, gapMs: number | null): { lastAt: number; at: number } | null {
  if (gapMs == null || log.feeds.some((feed) => feed.endedAt == null)) return null;
  const lastAt = feedStarts(log.feeds).at(-1);
  return lastAt == null ? null : { lastAt, at: lastAt + gapMs };
}

const BUSY_HOURS = 3;
const MIN_BUSY_FEEDS = 14;
/** An even spread puts an eighth of the feeds in any three hours. Less than this is not a pattern. */
const MIN_BUSY_SHARE = 0.2;

/** The three hours of the day when most feeds of these days began. Null when they are spread out. */
export function busiestHours(
  log: ActivityLog,
  from: string,
  to: string,
): { fromHour: number; toHour: number; share: number } | null {
  const perHour = Array.from({ length: 24 }, () => 0);
  let count = 0;
  for (const start of feedStarts(log.feeds)) {
    const at = new Date(start);
    const day = localDateKey(at.toISOString());
    if (day < from || day > to) continue;
    perHour[at.getHours()] = (perHour[at.getHours()] ?? 0) + 1;
    count += 1;
  }
  if (count < MIN_BUSY_FEEDS) return null;
  let best = { hour: 0, feeds: -1 };
  for (let hour = 0; hour < 24; hour += 1) {
    let feeds = 0;
    for (let step = 0; step < BUSY_HOURS; step += 1) feeds += perHour[(hour + step) % 24] ?? 0;
    if (feeds > best.feeds) best = { hour, feeds };
  }
  const share = best.feeds / count;
  if (share < MIN_BUSY_SHARE) return null;
  return { fromHour: best.hour, toHour: (best.hour + BUSY_HOURS) % 24, share };
}

/** The longest sleep ever logged and the day it began. */
export function longestSleep(log: ActivityLog, nowMs: number): { ms: number; date: string } | null {
  let best: { from: number; to: number } | null = null;
  for (const span of sleepSpans(log.sleeps, nowMs)) {
    if (!best || span.to - span.from > best.to - best.from) best = span;
  }
  return best && { ms: best.to - best.from, date: localDateKey(new Date(best.from).toISOString()) };
}

/** Totals since the first entry. Null for an empty log. */
export function soFar(log: ActivityLog, nowMs: number): (Totals & { since: string }) | null {
  const times = [
    ...log.feeds.map((row) => row.startedAt),
    ...log.sleeps.map((row) => row.startedAt),
    ...log.tummies.map((row) => row.startedAt),
    ...log.diapers.map((row) => row.at),
  ].map((iso) => Date.parse(iso));
  if (times.length === 0) return null;
  const first = times.reduce((least, ms) => Math.min(least, ms), Infinity);
  return { ...totaller(log, nowMs)(first, nowMs + HOUR_MS), since: localDateKey(new Date(first).toISOString()) };
}

/** Whether milk is better shown as bottle ml than as nursing time. */
export function usesBottles(log: ActivityLog, nowMs: number): boolean {
  return log.feeds.some((feed) => feed.kind === "bottle" && nowMs - Date.parse(feed.startedAt) < 30 * 24 * HOUR_MS);
}

function dayRange(day: string): { from: number; to: number } {
  const { startIso, endIso } = localDayIsoRange(day);
  return { from: Date.parse(startIso), to: Date.parse(endIso) };
}

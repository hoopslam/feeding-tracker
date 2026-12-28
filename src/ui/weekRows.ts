import type { WeekStats } from "@/domain/stats";
import type { Locale, MessageKey, Translate } from "@/i18n";
import { formatNumber, formatSpan } from "@/i18n/format";

export type WeekRow = {
  label: string;
  value: string;
  /** Against the seven days before, such as `+20m`. Null when either week has no value. */
  change: string | null;
};

type Key = keyof WeekStats;
type Format = (value: number, locale: Locale, t: Translate) => string;

const span: Format = (value, locale) => formatSpan(value, locale);
const count: Format = (value) => formatNumber(value);
const ml: Format = (value) => `${Math.round(value)} ml`;
/** A part of a whole with its counterpart, such as left and right. */
const split: Format = (value) => {
  const percent = Math.round(value * 100);
  return `${percent}% / ${100 - percent}%`;
};

const ROWS: readonly { key: Key; label: MessageKey; format: Format; sleep?: true }[] = [
  { key: "feedsPerDay", label: "statFeeds", format: count },
  { key: "feedGapMs", label: "statFeedGap", format: span },
  { key: "nightStretchMs", label: "statNightStretch", format: span },
  { key: "breastMsPerDay", label: "statBreast", format: span },
  { key: "leftShare", label: "statSides", format: split },
  { key: "bottleMlPerDay", label: "statBottle", format: ml },
  { key: "formulaShare", label: "statContents", format: split },
  { key: "changesPerDay", label: "statChanges", format: count },
  { key: "changeGapMs", label: "statChangeGap", format: span },
  { key: "sleepMsPerDay", label: "statSleep", format: span, sleep: true },
  { key: "longestSleepMs", label: "statLongestSleep", format: span, sleep: true },
  { key: "awakeMsPerDay", label: "statAwakePerDay", format: span, sleep: true },
  { key: "longestAwakeMs", label: "statLongestAwake", format: span, sleep: true },
  { key: "awakeGapMs", label: "statAwake", format: span, sleep: true },
];

/** These need complete days of sleep, and say so when there are too few. */
const NEEDS_FULL_DAYS: readonly Key[] = ["sleepMsPerDay", "awakeMsPerDay"];

/** The week in words. A missing value is left out instead of shown as zero. Empty when nothing was logged. */
export function weekRows(
  week: WeekStats,
  before: WeekStats,
  { trackSleep, locale, t }: { trackSleep: boolean; locale: Locale; t: Translate },
): WeekRow[] {
  const shown = ROWS.filter((row) => trackSleep || !row.sleep);
  if (shown.every(({ key }) => week[key] == null)) return [];
  return shown.flatMap(({ key, label, format }): WeekRow[] => {
    const value = week[key];
    if (value == null) {
      return NEEDS_FULL_DAYS.includes(key) ? [{ label: t(label), value: t("notEnoughSleep"), change: null }] : [];
    }
    const previous = before[key];
    const change =
      previous == null ? null : format === split ? splitChange(value, previous, t) : signed(value - previous, (size) => format(size, locale, t));
    return [{ label: t(label), value: format(value, locale, t), change }];
  });
}

/** Neutral on purpose: a sign and an amount, never better or worse. */
function signed(difference: number, format: (size: number) => string): string {
  const size = format(Math.abs(difference));
  if (size === format(0)) return `±${size}`;
  return `${difference > 0 ? "+" : "−"}${size}`;
}

function splitChange(value: number, previous: number, t: Translate): string {
  const points = Math.round(value * 100) - Math.round(previous * 100);
  const first = signed(points, String);
  return t("points", { change: points === 0 ? first : `${first} / ${signed(-points, String)}` });
}

import { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { G, Line, Path, Rect } from "react-native-svg";

import type { Repository } from "@/data/repository";
import { axisTicks, chartDays, type ChartRange } from "@/domain/chartRange";
import { localDateKey, todayDateKey } from "@/domain/dates";
import type { ActivityLog } from "@/domain/session";
import { feedStarts, tummyDays } from "@/domain/stats";
import type { Baby } from "@/domain/types";
import type { Locale, MessageKey, Translate } from "@/i18n";
import { formatDay, formatNumber, formatSpan, formatWeekday } from "@/i18n/format";
import { useLog } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { ChartText } from "@/ui/ChartText";
import { Choice, InfoLine } from "@/ui/controls";
import { Legend } from "@/ui/Legend";
import { Text } from "@/ui/text";
import { space, useColors, type Colors } from "@/ui/theme";
import { useMinute } from "@/ui/useNow";
import { useRepositoryQuery } from "@/ui/useRepositoryQuery";

type Kind = "bottle" | "feeds" | "change" | "sleep" | "tummy";
/** One day's stacked amounts: ml, or feeds, or only wet then dirty, or hours, or minutes. */
type Day = {
  date: string;
  parts: number[];
  /** What the average takes from this day, when that is not all of it. */
  counted?: number;
};

const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;
const HEIGHT = 168;
const PAD = { left: 36, right: 4, top: 22, bottom: 22 };

const CHARTS: Record<
  Kind,
  {
    title: MessageKey;
    note: MessageKey;
    steps: readonly number[];
    colors: readonly (keyof Colors)[];
    read: (repository: Repository, babyId: string, from: string, to: string, nowIso: string, log: ActivityLog) => Promise<Day[]>;
    /** A day's total or an average, in words. */
    amount: (total: number, locale: Locale, t: Translate) => string;
    short: (total: number) => string;
  }
> = {
  bottle: {
    title: "chartBottle",
    note: "chartBottleNote",
    steps: [50, 100, 200, 500, 1000],
    colors: ["feedMark"],
    read: async (repository, babyId, from, to) =>
      (await repository.dailyBottleMl(babyId, from, to)).map((row) => ({ date: row.date, parts: [row.ml] })),
    amount: (total) => `${Math.round(total)} ml`,
    short: (total) => String(Math.round(total)),
  },
  feeds: {
    title: "feedsToday",
    note: "chartFeedsNote",
    steps: [1, 2, 5, 10],
    colors: ["feedMark"],
    read: async (_repository, _babyId, from, to, _nowIso, log) => {
      const perDay = new Map<string, number>();
      for (const start of feedStarts(log.feeds)) {
        const date = localDateKey(new Date(start).toISOString());
        if (date >= from && date <= to) perDay.set(date, (perDay.get(date) ?? 0) + 1);
      }
      return [...perDay].map(([date, feeds]) => ({ date, parts: [feeds] }));
    },
    amount: (total, _locale, t) => t("times", { count: formatNumber(total) }),
    short: formatNumber,
  },
  change: {
    title: "chartChanges",
    note: "chartChangesNote",
    steps: [1, 2, 5, 10],
    colors: ["change", "changeDirty"],
    read: async (repository, babyId, from, to) =>
      (await repository.dailyChangeCounts(babyId, from, to)).map((row) => ({ date: row.date, parts: [row.changes - row.poop, row.poop] })),
    amount: (total, _locale, t) => t("times", { count: formatNumber(total) }),
    short: formatNumber,
  },
  sleep: {
    title: "sleep",
    note: "chartSleepNote",
    steps: [1, 2, 4, 6],
    colors: ["sleepMark"],
    read: async (repository, babyId, from, to, nowIso) =>
      (await repository.dailySleepHours(babyId, from, to, nowIso)).map((row) => ({
        date: row.date,
        parts: [row.hours],
        counted: row.countedHours,
      })),
    amount: (total, locale) => formatSpan(total * HOUR_MS, locale),
    short: formatNumber,
  },
  tummy: {
    title: "tummyTime",
    note: "chartTummyNote",
    steps: [5, 10, 20, 30, 60],
    colors: ["tummyMark"],
    read: async (_repository, _babyId, from, to, nowIso, log) =>
      [...tummyDays(log.tummies, Date.parse(nowIso))]
        .filter(([date]) => date >= from && date <= to)
        .map(([date, { ms }]) => ({ date, parts: [ms / MINUTE_MS] })),
    amount: (total, locale) => formatSpan(total * MINUTE_MS, locale),
    short: (total) => String(Math.round(total)),
  },
};

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

/** Totals per day for the last week or the last thirty days. */
export function DailyChart({
  kind,
  baby,
  behind,
}: {
  kind: Kind;
  baby: Baby;
  /** The color the chart is drawn on. */
  behind: string;
}) {
  const chart = CHARTS[kind];
  const { locale } = useSettings();
  const t = useT();
  const now = useMinute();
  const today = todayDateKey(new Date(now));
  const [range, setRange] = useState<ChartRange>("7");
  const [picked, setPicked] = useState<string | null>(null);

  const dates = chartDays(range, today, baby.birthDate);
  const [from, to] = [dates[0], dates[dates.length - 1]];
  const read = useDailyTotals(kind, baby.id, from ?? "", to ?? "", now);
  const byDate = new Map(read?.map((day) => [day.date, day]));
  const days = dates.map((date): Day => byDate.get(date) ?? { date, parts: chart.colors.map(() => 0) });

  // Days without a single entry are days nobody logged, so they do not count as zero.
  const logged = days.map((day) => day.counted ?? sum(day.parts)).filter((total) => total > 0);
  const average = logged.length > 0 ? sum(logged) / logged.length : null;
  const inWords = average == null ? "—" : t("averagePerDay", { amount: chart.amount(average, locale, t) });
  const describe = (day: Day) =>
    [
      formatDay(day.date, locale),
      kind === "change"
        ? `${t("pee")} ${day.parts[0]} · ${t("dirtyOrMixed")} ${day.parts[1]}`
        : chart.amount(sum(day.parts), locale, t),
    ].join(" · ");
  const shown = days.find((day) => day.date === picked);

  return (
    <View style={styles.content}>
      <View style={styles.title}>
        <Text variant="heading" accessibilityRole="header" style={styles.fill}>
          {t(chart.title)}
        </Text>
        <Text variant="strong" tabular>
          {inWords}
        </Text>
      </View>
      <Choice
        label={t("range")}
        color={kind === "bottle" || kind === "feeds" ? "feed" : kind}
        value={range}
        onChange={(next) => {
          setRange(next);
          setPicked(null);
        }}
        options={[
          { value: "7", label: t("range7") },
          { value: "30", label: t("range30") },
        ]}
      />
      <Bars
        describe={describe}
        short={chart.short}
        average={average}
        behind={behind}
        days={days}
        ticks={axisTicks(Math.max(0, ...days.map((day) => sum(day.parts))), chart.steps)}
        fills={chart.colors}
        picked={picked}
        onPick={(date) => setPicked(date === picked ? null : date)}
      />
      {shown ? (
        <Text variant="strong" accessibilityLiveRegion="polite">
          {describe(shown)}
        </Text>
      ) : null}
      {kind === "change" ? <ChangeLegend /> : null}
      <InfoLine summary={t("howCounted")} detail={t(chart.note)} />
    </View>
  );
}

function useDailyTotals(kind: Kind, babyId: string, from: string, to: string, now: number): Day[] | null {
  const log = useLog();
  const load = useCallback(
    async (repository: Repository) =>
      from ? CHARTS[kind].read(repository, babyId, from, to, new Date(now).toISOString(), log) : [],
    [kind, babyId, from, to, now, log],
  );
  return useRepositoryQuery(load, log);
}

function ChangeLegend() {
  const colors = useColors();
  const t = useT();
  return (
    <Legend
      items={[
        { label: t("pee"), mark: { backgroundColor: colors.change } },
        { label: t("dirtyOrMixed"), mark: { backgroundColor: colors.changeDirty } },
      ]}
    />
  );
}

const BAR_RADIUS = 4;
/** Only the free end of a bar is round. */
function barPath(x: number, top: number, width: number, height: number): string {
  const r = Math.min(BAR_RADIUS, width / 2, height);
  return `M ${x} ${top + height} V ${top + r} Q ${x} ${top} ${x + r} ${top} H ${x + width - r} Q ${x + width} ${top} ${x + width} ${top + r} V ${top + height} Z`;
}

function Bars({
  describe,
  short,
  average,
  behind,
  days,
  ticks,
  fills,
  picked,
  onPick,
}: {
  /** One day in words, for screen readers. */
  describe: (day: Day) => string;
  /** A total in as few characters as possible, for over its bar. */
  short: (total: number) => string;
  average: number | null;
  behind: string;
  days: readonly Day[];
  ticks: readonly number[];
  fills: readonly (keyof Colors)[];
  picked: string | null;
  onPick: (date: string) => void;
}) {
  const { locale } = useSettings();
  const colors = useColors();
  const [width, setWidth] = useState(0);
  /** Few enough bars to write each value over its own, which needs no axis. */
  const labelled = days.length <= 10;
  const left = labelled ? 0 : PAD.left;
  const plot = HEIGHT - PAD.top - PAD.bottom;
  // Zero until the first layout.
  const slot = Math.max(0, width - left - PAD.right) / Math.max(1, days.length);
  const heightOf = (value: number) => (value / (ticks[ticks.length - 1] || 1)) * plot;
  const floor = PAD.top + plot;
  const inset = labelled ? 0.16 : 0.12;

  return (
    <View style={styles.chart} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <Svg width={width} height={HEIGHT}>
        {(labelled ? [0] : ticks).map((tick) => (
          <G key={tick}>
            <Line x1={left} x2={width - PAD.right} y1={floor - heightOf(tick)} y2={floor - heightOf(tick)} stroke={colors.border} />
            {labelled ? null : (
              <ChartText x={left - 6} y={floor - heightOf(tick) + 4} textAnchor="end">
                {tick}
              </ChartText>
            )}
          </G>
        ))}
        {average ? (
          <Line
            x1={left}
            x2={width - PAD.right}
            y1={floor - heightOf(average)}
            y2={floor - heightOf(average)}
            stroke={colors.text}
            strokeWidth={1.5}
            strokeDasharray="2 4"
          />
        ) : null}
        {days.map((day, index) => {
          const x = left + slot * index;
          const total = sum(day.parts);
          const bar = { x: x + slot * inset, width: slot * (1 - inset * 2) };
          const faded = picked != null && picked !== day.date;
          return (
            <G key={day.date}>
              <G opacity={faded ? 0.4 : 1}>
                {day.parts.map((part, at) => {
                  if (part <= 0 || slot === 0) return null;
                  const top = floor - heightOf(sum(day.parts.slice(0, at + 1)));
                  const onTop = sum(day.parts.slice(at + 1)) === 0;
                  const fill = colors[fills[at] ?? "feedMark"];
                  // A gap keeps stacked parts apart.
                  const height = Math.max(1, heightOf(part) - (at > 0 ? 2 : 0));
                  return onTop ? (
                    <Path key={fills[at]} d={barPath(bar.x, top, bar.width, height)} fill={fill} />
                  ) : (
                    <Rect key={fills[at]} x={bar.x} y={top} width={bar.width} height={height} fill={fill} />
                  );
                })}
              </G>
              {labelled && total > 0 ? (
                // Once in the background color and wider, so the average line does not run through it.
                [true, false].map((halo) => (
                  <ChartText
                    key={String(halo)}
                    x={x + slot / 2}
                    y={floor - heightOf(total) - 6}
                    textAnchor="middle"
                    fill={halo ? behind : colors.text}
                    stroke={halo ? behind : "none"}
                    strokeWidth={halo ? 6 : 0}
                    fontSize={12}
                  >
                    {short(total)}
                  </ChartText>
                ))
              ) : null}
              {labelled || index % 5 === 0 ? (
                <ChartText x={x + slot / 2} y={HEIGHT - 4} textAnchor="middle" fill={colors.text}>
                  {labelled ? formatWeekday(day.date, locale) : Number(day.date.slice(8))}
                </ChartText>
              ) : null}
            </G>
          );
        })}
      </Svg>
      {/* The whole column is the target, so a short bar is as easy to tap as a tall one. */}
      <View style={[styles.columns, { left }]}>
        {days.map((day) => (
          <Pressable
            key={day.date}
            accessibilityRole="button"
            accessibilityLabel={describe(day)}
            accessibilityState={{ selected: day.date === picked }}
            onPress={() => onPick(day.date)}
            style={styles.fill}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.m },
  title: { flexDirection: "row", alignItems: "baseline", gap: space.s },
  fill: { flex: 1 },
  chart: { height: HEIGHT },
  columns: { position: "absolute", top: 0, bottom: 0, right: PAD.right, flexDirection: "row" },
});

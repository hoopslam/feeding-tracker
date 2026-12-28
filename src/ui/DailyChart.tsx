import { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { G, Line, Rect } from "react-native-svg";

import type { Repository } from "@/data/repository";
import { axisTicks, chartDays, type ChartRange } from "@/domain/chartRange";
import { todayDateKey } from "@/domain/dates";
import type { Baby } from "@/domain/types";
import type { Locale, MessageKey, Translate } from "@/i18n";
import { formatDay, formatNumber, formatSpan } from "@/i18n/format";
import { useLog } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { ChartText } from "@/ui/ChartText";
import { Choice, InfoLine } from "@/ui/controls";
import { Card } from "@/ui/layout";
import { Legend } from "@/ui/Legend";
import { MonthNav } from "@/ui/MonthNav";
import { Text } from "@/ui/text";
import { space, useColors, type Colors } from "@/ui/theme";
import { useMinute } from "@/ui/useNow";
import { useRepositoryQuery } from "@/ui/useRepositoryQuery";

type Kind = "bottle" | "change" | "sleep";
/** One day's stacked amounts: ml, or wet then dirty, or hours. */
type Day = {
  date: string;
  parts: number[];
  /** What the average takes from this day, when that is not all of it. */
  counted?: number;
};

const HOUR_MS = 3_600_000;
const HEIGHT = 168;
const PAD = { left: 36, right: 4, top: 10, bottom: 22 };

const CHARTS: Record<
  Kind,
  {
    title: MessageKey;
    note: MessageKey;
    steps: readonly number[];
    colors: readonly (keyof Colors)[];
    read: (repository: Repository, babyId: string, from: string, to: string, nowIso: string) => Promise<Day[]>;
    /** A day's total or an average, in words. */
    amount: (total: number, locale: Locale, t: Translate) => string;
  }
> = {
  bottle: {
    title: "chartBottle",
    note: "chartBottleNote",
    steps: [50, 100, 200, 500, 1000],
    colors: ["feed"],
    read: async (repository, babyId, from, to) =>
      (await repository.dailyBottleMl(babyId, from, to)).map((row) => ({ date: row.date, parts: [row.ml] })),
    amount: (total) => `${Math.round(total)} ml`,
  },
  change: {
    title: "chartChanges",
    note: "chartChangesNote",
    steps: [1, 2, 5, 10],
    colors: ["change", "changeDirty"],
    read: async (repository, babyId, from, to) =>
      (await repository.dailyChangeCounts(babyId, from, to)).map((row) => ({ date: row.date, parts: [row.wet, row.poop] })),
    amount: (total, _locale, t) => t("times", { count: formatNumber(total) }),
  },
  sleep: {
    title: "sleep",
    note: "chartSleepNote",
    steps: [1, 2, 4, 6],
    colors: ["sleep"],
    read: async (repository, babyId, from, to, nowIso) =>
      (await repository.dailySleepHours(babyId, from, to, nowIso)).map((row) => ({
        date: row.date,
        parts: [row.hours],
        counted: row.countedHours,
      })),
    amount: (total, locale) => formatSpan(total * HOUR_MS, locale),
  },
};

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

/** Totals per day for the last week, the last thirty days, or one month. */
export function DailyChart({ kind, baby }: { kind: Kind; baby: Baby }) {
  const chart = CHARTS[kind];
  const { locale } = useSettings();
  const t = useT();
  const now = useMinute();
  const today = todayDateKey(new Date(now));
  const [range, setRange] = useState<ChartRange>("7");
  const [month, setMonth] = useState(today.slice(0, 7));
  const [picked, setPicked] = useState<string | null>(null);

  const dates = chartDays(range, month, today, baby.birthDate);
  const [from, to] = [dates[0], dates[dates.length - 1]];
  const read = useDailyTotals(kind, baby.id, from ?? "", to ?? "", now);
  const byDate = new Map(read?.map((day) => [day.date, day]));
  const days = dates.map((date): Day => byDate.get(date) ?? { date, parts: chart.colors.map(() => 0) });

  // Days without a single entry are days nobody logged, so they do not count as zero.
  const logged = days.map((day) => day.counted ?? sum(day.parts)).filter((total) => total > 0);
  const average =
    logged.length > 0 ? t("averagePerDay", { amount: chart.amount(sum(logged) / logged.length, locale, t) }) : "—";
  const describe = (day: Day) =>
    [
      formatDay(day.date, locale),
      kind === "change"
        ? `${t("pee")} ${day.parts[0]} · ${t("poop")} ${day.parts[1]}`
        : chart.amount(sum(day.parts), locale, t),
    ].join(" · ");
  const shown = days.find((day) => day.date === picked);

  return (
    <Card>
      <View style={styles.title}>
        <Text variant="heading" accessibilityRole="header" style={styles.fill}>
          {t(chart.title)}
        </Text>
        <Text variant="small" tone="textMuted" tabular>
          {average}
        </Text>
      </View>
      <Choice
        label={t("range")}
        color={kind === "bottle" ? "feed" : kind}
        value={range}
        onChange={(next) => {
          setRange(next);
          setPicked(null);
        }}
        options={[
          { value: "7", label: t("range7") },
          { value: "30", label: t("range30") },
          { value: "month", label: t("rangeMonth") },
        ]}
      />
      {range === "month" ? (
        <MonthNav month={month} min={baby.birthDate.slice(0, 7)} max={today.slice(0, 7)} onChange={setMonth} />
      ) : null}
      <Bars
        describe={describe}
        days={days}
        ticks={axisTicks(Math.max(0, ...days.map((day) => sum(day.parts))), chart.steps)}
        fills={chart.colors}
        picked={picked}
        onPick={setPicked}
      />
      {shown ? (
        <Text variant="strong" accessibilityLiveRegion="polite">
          {describe(shown)}
        </Text>
      ) : null}
      {kind === "change" ? <ChangeLegend /> : null}
      <InfoLine summary={t("howCounted")} detail={t(chart.note)} />
    </Card>
  );
}

function useDailyTotals(kind: Kind, babyId: string, from: string, to: string, now: number): Day[] | null {
  const load = useCallback(
    async (repository: Repository) =>
      from ? CHARTS[kind].read(repository, babyId, from, to, new Date(now).toISOString()) : [],
    [kind, babyId, from, to, now],
  );
  return useRepositoryQuery(load, useLog());
}

function ChangeLegend() {
  const colors = useColors();
  const t = useT();
  return (
    <Legend
      items={[
        { label: t("pee"), mark: { backgroundColor: colors.change } },
        { label: t("poop"), mark: { backgroundColor: colors.changeDirty } },
      ]}
    />
  );
}

function Bars({
  describe,
  days,
  ticks,
  fills,
  picked,
  onPick,
}: {
  /** One day in words, for screen readers. */
  describe: (day: Day) => string;
  days: readonly Day[];
  ticks: readonly number[];
  fills: readonly (keyof Colors)[];
  picked: string | null;
  onPick: (date: string) => void;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const plot = HEIGHT - PAD.top - PAD.bottom;
  // Zero until the first layout.
  const slot = Math.max(0, width - PAD.left - PAD.right) / Math.max(1, days.length);
  const heightOf = (value: number) => (value / (ticks[ticks.length - 1] || 1)) * plot;
  const floor = PAD.top + plot;
  const labelEvery = days.length > 10 ? 5 : 1;

  return (
    <View style={styles.chart} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <Svg width={width} height={HEIGHT}>
        {ticks.map((tick) => (
          <G key={tick}>
            <Line
              x1={PAD.left}
              x2={width - PAD.right}
              y1={floor - heightOf(tick)}
              y2={floor - heightOf(tick)}
              stroke={colors.border}
            />
            <ChartText x={PAD.left - 6} y={floor - heightOf(tick) + 4} textAnchor="end">
              {tick}
            </ChartText>
          </G>
        ))}
        {days.map((day, index) => {
          const x = PAD.left + slot * index;
          return (
            <G key={day.date}>
              {day.parts.map((part, at) => (
                <Rect
                  key={fills[at]}
                  x={x + slot * 0.2}
                  y={floor - heightOf(sum(day.parts.slice(0, at + 1)))}
                  width={slot * 0.6}
                  height={heightOf(part)}
                  fill={colors[fills[at] ?? "feed"]}
                />
              ))}
              {index % labelEvery === 0 ? (
                <ChartText x={x + slot / 2} y={HEIGHT - 4} textAnchor="middle">
                  {Number(day.date.slice(8))}
                </ChartText>
              ) : null}
            </G>
          );
        })}
      </Svg>
      {/* The whole column is the target, so a short bar is as easy to tap as a tall one. */}
      <View style={styles.columns}>
        {days.map((day) => (
          <Pressable
            key={day.date}
            accessibilityRole="button"
            accessibilityLabel={describe(day)}
            accessibilityState={{ selected: day.date === picked }}
            onPress={() => onPick(day.date)}
            style={[styles.fill, day.date === picked ? { backgroundColor: colors.border } : null]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { flexDirection: "row", alignItems: "baseline", gap: space.s },
  fill: { flex: 1 },
  chart: { height: HEIGHT },
  columns: { position: "absolute", top: 0, bottom: 0, left: PAD.left, right: PAD.right, flexDirection: "row" },
});

import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G, Line, Rect, Text as SvgText } from "react-native-svg";

import { addDays, localDateKey, parseIsoDate, todayDateKey } from "@/domain/dates";
import { countDiaper } from "@/domain/diapers";
import { sleepOverlapMs } from "@/domain/sleep";
import type { Diaper, Feed, Sleep, WeightEntry } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { YAxisTitle, yTickX } from "@/ui/chartAxis";
import { useColors } from "@/ui/theme";
import { InfoLine } from "@/ui/ui";

const DAYS = 7;
const HEIGHT = 168;
const PAD = { left: 44, right: 6, top: 14, bottom: 22 };

export function WeekChart({
  kind,
  locale,
  feeds,
  diapers,
  sleeps,
  now,
}: {
  kind: "feed" | "change" | "sleep";
  locale: Locale;
  birthDate: string;
  birthWeightG: number;
  weights: readonly WeightEntry[];
  feeds: readonly Feed[];
  diapers: readonly Diaper[];
  sleeps: readonly Sleep[];
  now: number;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const minute = Math.floor(now / 60_000);
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const model = useMemo(() => {
    const today = todayDateKey(new Date(minute * 60_000));
    const dates = Array.from({ length: DAYS }, (_, index) => addDays(today, index - (DAYS - 1)));
    if (kind === "feed") return { kind, days: feedDays(dates, feeds) } as const;
    if (kind === "change") return { kind, days: changeDays(dates, diapers) } as const;
    return { kind: "sleep" as const, days: sleepDays(dates, sleeps, minute * 60_000) };
  }, [diapers, feeds, kind, minute, sleeps]);

  const title = t(kind === "feed" ? "feedWeekTitle" : kind === "change" ? "changeWeekTitle" : "sleepWeekTitle");
  const note = t(kind === "feed" ? "feedWeekNote" : kind === "change" ? "changeWeekNote" : "sleepWeekNote");
  const summary = t(kind === "feed" ? "feedWeekSummary" : kind === "change" ? "changeWeekSummary" : "sleepWeekSummary");

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.block}>
      <Text style={[styles.title, { color: colors.ink }]}>{title}</Text>
      <InfoLine summary={summary} detail={note} />
      {width > 0 && model.kind === "feed" ? <FeedBars days={model.days} width={width} locale={locale} /> : null}
      {width > 0 && model.kind === "change" ? <ChangeBars days={model.days} width={width} locale={locale} /> : null}
      {width > 0 && model.kind === "sleep" ? <SleepBars days={model.days} width={width} locale={locale} /> : null}
      {model.kind === "feed" && model.days.some((day) => day.breast) ? (
        <Text style={{ color: colors.muted, fontSize: 12 }}>{t("includesBreastfeeds")}</Text>
      ) : null}
      {model.kind === "change" ? (
        <View style={styles.legend}>
          <Text style={{ color: colors.diaper, fontWeight: "700" }}>{t("pee")}</Text>
          <Text style={{ color: colors.primary, fontWeight: "700" }}>{t("poop")}</Text>
        </View>
      ) : null}
    </View>
  );
}

type FeedDay = { date: string; ml: number; breast: boolean };
type SleepDay = { date: string; hours: number };

function feedDays(dates: string[], feeds: readonly Feed[]): FeedDay[] {
  const active = feeds.filter((feed) => feed.deletedAt == null);
  return dates.map((date) => {
    let ml = 0;
    let breast = false;
    for (const feed of active) {
      if (localDateKey(feed.startedAt) !== date) continue;
      if (feed.kind === "breast") breast = true;
      else if (feed.bottleMl != null) ml += feed.bottleMl;
    }
    return { date, ml, breast };
  });
}

function changeDays(dates: string[], diapers: readonly Diaper[]) {
  const active = diapers.filter((row) => row.deletedAt == null);
  return dates.map((date) => {
    let wet = 0;
    let poop = 0;
    for (const diaper of active) {
      if (localDateKey(diaper.at) !== date) continue;
      const count = countDiaper(diaper.kind);
      wet += count.wet;
      poop += count.poop;
    }
    return { date, wet, poop };
  });
}

/** About 3–6 ticks, preferring `preferred` among the rounded steps. */
function axisScale(dataMax: number, steps: number[], preferred: number): { top: number; ticks: number[] } {
  const max = Math.max(0, dataMax);
  let step = preferred;
  let top = preferred * 2;
  let found = false;
  let best = Infinity;
  for (const next of steps) {
    const span = max <= 0 ? next * 2 : Math.ceil(max / next) * next;
    const count = Math.round(span / next) + 1;
    if (count < 3 || count > 6) continue;
    const distance = Math.abs(Math.log(next / preferred));
    if (!found || distance < best) {
      found = true;
      best = distance;
      step = next;
      top = span;
    }
  }
  if (!found) {
    step = steps[0] ?? preferred;
    top = Math.max(step * 2, Math.ceil(max / step) * step);
  }
  const ticks: number[] = [];
  for (let value = 0; value <= top + step * 0.001; value += step) ticks.push(Math.round(value));
  return { top, ticks };
}

function sleepDays(dates: string[], sleeps: readonly Sleep[], nowMs: number): SleepDay[] {
  const active = sleeps.filter((row) => row.deletedAt == null);
  return dates.map((date) => ({
    date,
    hours: active.reduce((sum, row) => sum + sleepOverlapMs(row, date, nowMs), 0) / 3_600_000,
  }));
}

function weekday(date: string, locale: Locale): string {
  return new Date(parseIsoDate(date)).toLocaleDateString(locale === "ko" ? "ko-KR" : "en-US", {
    weekday: "narrow",
    timeZone: "UTC",
  });
}

function FeedBars({ days, width, locale }: { days: FeedDay[]; width: number; locale: Locale }) {
  const colors = useColors();
  const scale = axisScale(Math.max(0, ...days.map((day) => day.ml)), [50, 100, 200, 500, 1000, 2000], 200);
  return (
    <Bars
      width={width}
      locale={locale}
      axis={translate(locale, "axisMl")}
      scale={scale}
      days={days.map((day) => ({ date: day.date, parts: [day.ml], colors: [colors.feed], mark: day.breast }))}
    />
  );
}

function ChangeBars({
  days,
  width,
  locale,
}: {
  days: { date: string; wet: number; poop: number }[];
  width: number;
  locale: Locale;
}) {
  const colors = useColors();
  const scale = axisScale(Math.max(0, ...days.map((day) => day.wet + day.poop)), [1, 2, 5, 10, 20], 2);
  return (
    <Bars
      width={width}
      locale={locale}
      axis={translate(locale, "axisCount")}
      scale={scale}
      days={days.map((day) => ({
        date: day.date,
        parts: [day.wet, day.poop],
        colors: [colors.diaper, colors.primary],
        mark: false,
      }))}
    />
  );
}

function SleepBars({ days, width, locale }: { days: SleepDay[]; width: number; locale: Locale }) {
  const colors = useColors();
  const scale = axisScale(Math.max(0, ...days.map((day) => day.hours)), [2, 4, 8, 12], 4);
  return (
    <Bars
      width={width}
      locale={locale}
      axis={translate(locale, "axisHours")}
      scale={scale}
      days={days.map((day) => ({ date: day.date, parts: [day.hours], colors: [colors.sleep], mark: false }))}
    />
  );
}

function Bars({
  width,
  locale,
  axis,
  scale,
  days,
}: {
  width: number;
  locale: Locale;
  axis: string;
  scale: { top: number; ticks: number[] };
  days: { date: string; parts: number[]; colors: string[]; mark: boolean }[];
}) {
  const colors = useColors();
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const slot = (width - PAD.left - PAD.right) / Math.max(1, days.length);
  const yOf = (value: number) => PAD.top + ((scale.top - value) / Math.max(scale.top, 1)) * innerH;
  return (
    <Svg width={width} height={HEIGHT}>
      <YAxisTitle label={axis} height={HEIGHT} fill={colors.ink} pad={PAD} />
      {scale.ticks.map((tick) => (
        <G key={tick}>
          <Line
            x1={PAD.left}
            x2={width - PAD.right}
            y1={yOf(tick)}
            y2={yOf(tick)}
            stroke={colors.line}
            strokeDasharray="3 3"
          />
          <SvgText x={yTickX(PAD)} y={yOf(tick) + 3} fill={colors.muted} fontSize={10} textAnchor="end">
            {tick}
          </SvgText>
        </G>
      ))}
      {days.map((day, index) => {
        const x = PAD.left + slot * index + slot * 0.22;
        const barW = slot * 0.56;
        let stacked = 0;
        return (
          <G key={day.date}>
            {day.parts.map((part, partIndex) => {
              const height = (part / Math.max(scale.top, 1)) * innerH;
              const y = PAD.top + innerH - stacked - height;
              stacked += height;
              return <Rect key={partIndex} x={x} y={y} width={barW} height={Math.max(part > 0 ? 2 : 0, height)} fill={day.colors[partIndex]} />;
            })}
            {day.mark ? <Circle cx={x + barW / 2} cy={7} r={3} fill={colors.ink} /> : null}
            <SvgText x={PAD.left + slot * index + slot * 0.28} y={HEIGHT - 4} fill={colors.muted} fontSize={10}>
              {weekday(day.date, locale)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

const styles = StyleSheet.create({
  block: { gap: 8 },
  title: { fontSize: 18, fontWeight: "800" },
  legend: { flexDirection: "row", gap: 12 },
});

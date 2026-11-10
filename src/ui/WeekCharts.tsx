import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G, Line, Rect, Text as SvgText } from "react-native-svg";

import { addDays, calendarDaysBetween, localDateKey, parseIsoDate, todayDateKey } from "@/domain/dates";
import { countDiaper, WET_REFERENCE_FROM_DAY, WET_REFERENCE_MIN } from "@/domain/diapers";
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
  birthDate,
  birthWeightG,
  weights,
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
    if (kind === "feed") return { kind, days: feedDays(dates, birthDate, birthWeightG, weights, feeds) } as const;
    if (kind === "change") return { kind, days: changeDays(dates, birthDate, diapers) } as const;
    return { kind: "sleep" as const, days: sleepDays(dates, sleeps, minute * 60_000) };
  }, [birthDate, birthWeightG, diapers, feeds, kind, minute, sleeps, weights]);

  const title = t(kind === "feed" ? "feedWeekTitle" : kind === "change" ? "changeWeekTitle" : "sleepWeekTitle");
  const note = t(kind === "feed" ? "feedWeekNote" : kind === "change" ? "changeWeekNote" : "sleepWeekNote");
  const summary = t(kind === "change" ? "wetChartLine" : "typicalRange");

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

type FeedDay = { date: string; ml: number; min: number | null; max: number | null; breast: boolean };
type SleepDay = { date: string; hours: number };

function feedDays(
  dates: string[],
  birthDate: string,
  birthWeightG: number,
  weights: readonly WeightEntry[],
  feeds: readonly Feed[],
): FeedDay[] {
  const active = feeds.filter((feed) => feed.deletedAt == null);
  return dates.map((date) => {
    let ml = 0;
    let breast = false;
    for (const feed of active) {
      if (localDateKey(feed.startedAt) !== date) continue;
      if (feed.kind === "breast") breast = true;
      else if (feed.bottleMl != null) ml += feed.bottleMl;
    }
    const grams = weightOnOrBefore(date, birthDate, birthWeightG, weights);
    const kg = grams == null ? null : grams / 1000;
    return {
      date,
      ml,
      min: kg == null ? null : kg * 150,
      max: kg == null ? null : kg * 200,
      breast,
    };
  });
}

function weightOnOrBefore(
  date: string,
  birthDate: string,
  birthWeightG: number,
  weights: readonly WeightEntry[],
): number | null {
  let bestStamp = "";
  let best: number | null = null;
  if (birthDate <= date && birthWeightG > 0) {
    bestStamp = birthDate;
    best = birthWeightG;
  }
  for (const weight of weights) {
    if (weight.deletedAt != null || !(weight.weightG > 0) || weight.measuredOn > date) continue;
    const stamp = `${weight.measuredOn}T${weight.updatedAt}`;
    if (stamp >= bestStamp) {
      bestStamp = stamp;
      best = weight.weightG;
    }
  }
  return best;
}

function changeDays(dates: string[], birthDate: string, diapers: readonly Diaper[]) {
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
    const ageDays = calendarDaysBetween(birthDate, date);
    return { date, wet, poop, wetReference: ageDays >= WET_REFERENCE_FROM_DAY ? WET_REFERENCE_MIN : null };
  });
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
  const max = Math.max(1, ...days.map((day) => day.ml), ...days.map((day) => day.max ?? 0));
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const slot = (width - PAD.left - PAD.right) / days.length;
  const yOf = (value: number) => PAD.top + ((max - value) / max) * innerH;
  return (
    <Svg width={width} height={HEIGHT}>
      <YAxisTitle label={translate(locale, "axisMl")} height={HEIGHT} fill={colors.ink} pad={PAD} />
      <SvgText x={yTickX(PAD)} y={yOf(max) + 4} fill={colors.muted} fontSize={10} textAnchor="end">
        {Math.round(max)}
      </SvgText>
      {days.map((day, index) => {
        const x = PAD.left + slot * index + slot * 0.22;
        const barW = slot * 0.56;
        const barH = (day.ml / max) * innerH;
        return (
          <G key={day.date}>
            {day.min != null && day.max != null ? (
              <>
                <Rect
                  x={x}
                  y={yOf(day.max)}
                  width={barW}
                  height={Math.max(1, yOf(day.min) - yOf(day.max))}
                  fill={colors.ink}
                  fillOpacity={0.12}
                />
                <Line x1={x} x2={x + barW} y1={yOf(day.min)} y2={yOf(day.min)} stroke={colors.ink} strokeWidth={1} />
                <Line x1={x} x2={x + barW} y1={yOf(day.max)} y2={yOf(day.max)} stroke={colors.ink} strokeWidth={1} />
              </>
            ) : null}
            <Rect x={x} y={PAD.top + innerH - barH} width={barW} height={Math.max(day.ml > 0 ? 2 : 0, barH)} fill={colors.feed} fillOpacity={0.85} />
            {day.breast ? <Circle cx={x + barW / 2} cy={7} r={3} fill={colors.ink} /> : null}
            <SvgText x={PAD.left + slot * index + slot * 0.28} y={HEIGHT - 4} fill={colors.muted} fontSize={10}>
              {weekday(day.date, locale)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

function ChangeBars({
  days,
  width,
  locale,
}: {
  days: { date: string; wet: number; poop: number; wetReference: number | null }[];
  width: number;
  locale: Locale;
}) {
  const colors = useColors();
  const max = Math.max(6, ...days.map((day) => day.wet + day.poop));
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const slot = (width - PAD.left - PAD.right) / Math.max(1, days.length);
  const yOf = (value: number) => PAD.top + ((max - value) / max) * innerH;
  const marked = days.map((day, index) => (day.wetReference != null ? index : -1)).filter((index) => index >= 0);
  return (
    <Svg width={width} height={HEIGHT}>
      <YAxisTitle label={translate(locale, "axisCount")} height={HEIGHT} fill={colors.ink} pad={PAD} />
      <SvgText x={yTickX(PAD)} y={yOf(max) + 4} fill={colors.muted} fontSize={10} textAnchor="end">
        {Math.round(max)}
      </SvgText>
      {marked.length > 0 ? (
        <Line
          x1={PAD.left + slot * (marked[0] ?? 0)}
          x2={PAD.left + slot * ((marked[marked.length - 1] ?? 0) + 1)}
          y1={yOf(6)}
          y2={yOf(6)}
          stroke={colors.ink}
          strokeDasharray="4 3"
        />
      ) : null}
      {days.map((day, index) => {
        const x = PAD.left + slot * index + slot * 0.22;
        const barW = slot * 0.56;
        const wetH = (day.wet / max) * innerH;
        const poopH = (day.poop / max) * innerH;
        const base = PAD.top + innerH;
        return (
          <G key={day.date}>
            <Rect x={x} y={base - wetH} width={barW} height={wetH} fill={colors.diaper} />
            <Rect x={x} y={base - wetH - poopH} width={barW} height={poopH} fill={colors.primary} />
            <SvgText x={PAD.left + slot * index + slot * 0.28} y={HEIGHT - 4} fill={colors.muted} fontSize={10}>
              {weekday(day.date, locale)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

function SleepBars({ days, width, locale }: { days: SleepDay[]; width: number; locale: Locale }) {
  const colors = useColors();
  const max = Math.max(17, ...days.map((day) => day.hours));
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const innerW = width - PAD.left - PAD.right;
  const slot = innerW / days.length;
  const yOf = (value: number) => PAD.top + ((max - value) / max) * innerH;
  return (
    <Svg width={width} height={HEIGHT}>
      <YAxisTitle label={translate(locale, "axisHours")} height={HEIGHT} fill={colors.ink} pad={PAD} />
      <SvgText x={yTickX(PAD)} y={yOf(max) + 4} fill={colors.muted} fontSize={10} textAnchor="end">
        {Math.round(max)}
      </SvgText>
      <Rect x={PAD.left} y={yOf(17)} width={innerW} height={Math.max(1, yOf(14) - yOf(17))} fill={colors.sleep} fillOpacity={0.22} />
      {days.map((day, index) => {
        const barH = (day.hours / max) * innerH;
        const x = PAD.left + slot * index + slot * 0.22;
        return (
          <G key={day.date}>
            <Rect
              x={x}
              y={PAD.top + innerH - barH}
              width={slot * 0.56}
              height={Math.max(day.hours > 0 ? 2 : 0, barH)}
              fill={colors.sleep}
            />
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

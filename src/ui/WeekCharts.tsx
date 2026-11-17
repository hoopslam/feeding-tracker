import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { G, Line, Rect, Text as SvgText } from "react-native-svg";

import { getRepository } from "@/data/sqliteRepository";
import { addDays, parseIsoDate, todayDateKey } from "@/domain/dates";
import { translate, type Locale } from "@/i18n";
import { formatDay } from "@/i18n/format";
import { YAxisTitle, yTickX } from "@/ui/chartAxis";
import { useColors } from "@/ui/theme";
import { InfoLine, Text } from "@/ui/ui";

const HEIGHT = 168;
const PAD = { left: 44, right: 6, top: 14, bottom: 22 };

type Range = "7" | "30" | "month";
type ChartDay = { date: string; ml: number; wet: number; poop: number; hours: number };

export function WeekChart({
  kind,
  locale,
  babyId,
  birthDate,
  refreshKey,
  now,
}: {
  kind: "feed" | "change" | "sleep";
  locale: Locale;
  babyId: string;
  birthDate: string;
  refreshKey: string;
  now: number;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const [range, setRange] = useState<Range>("7");
  const [month, setMonth] = useState(() => todayDateKey().slice(0, 7));
  const [days, setDays] = useState<ChartDay[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const minute = Math.floor(now / 60_000);
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) => translate(locale, key, vars);
  const today = todayDateKey(new Date(minute * 60_000));
  const birthMonth = birthDate.slice(0, 7);
  const thisMonth = today.slice(0, 7);

  useEffect(() => {
    const dates = windowDates(range, today, month, birthDate);
    if (!babyId || dates.length === 0) {
      setDays([]);
      return;
    }
    let cancelled = false;
    const start = dates[0] ?? today;
    const end = dates[dates.length - 1] ?? today;
    void getRepository().then(async (repository) => {
      const loaded = dates.map((date) => ({ date, ml: 0, wet: 0, poop: 0, hours: 0 }));
      const byDate = new Map(loaded.map((day) => [day.date, day]));
      if (kind === "feed") {
        const rows = await repository.dailyBottleMl(babyId, start, end);
        for (const row of rows) {
          const day = byDate.get(row.date);
          if (day) day.ml = row.ml;
        }
      } else if (kind === "change") {
        const rows = await repository.dailyChangeCounts(babyId, start, end);
        for (const row of rows) {
          const day = byDate.get(row.date);
          if (day) {
            day.wet = row.wet;
            day.poop = row.poop;
          }
        }
      } else {
        const rows = await repository.dailySleepHours(babyId, start, end, new Date(minute * 60_000).toISOString());
        for (const row of rows) {
          const day = byDate.get(row.date);
          if (day) day.hours = row.hours;
        }
      }
      if (!cancelled) setDays(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [babyId, birthDate, kind, minute, month, range, refreshKey, today]);

  const title = t(kind === "feed" ? "feedWeekTitle" : kind === "change" ? "changeWeekTitle" : "sleepWeekTitle");
  const average = rangeAverage(days, kind, locale, t);
  const note = t(kind === "feed" ? "feedWeekNote" : kind === "change" ? "changeWeekNote" : "sleepWeekNote");
  const summary = t(kind === "feed" ? "feedWeekSummary" : kind === "change" ? "changeWeekSummary" : "sleepWeekSummary");
  const pickedDay = days.find((day) => day.date === picked);
  const labelEvery = range === "7" ? 1 : 5;

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.block}>
      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: colors.ink }]}>{title}</Text>
        <Text style={{ color: colors.muted, fontWeight: "700" }}>{average ?? "—"}</Text>
      </View>
      <View style={styles.ranges}>
        {(["7", "30", "month"] as const).map((value) => {
          const selected = range === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="button"
              onPress={() => {
                setRange(value);
                setPicked(null);
              }}
              style={[styles.range, { backgroundColor: selected ? colors.pageCard : colors.bg, borderColor: selected ? colors.pageInk : colors.pageLine }]}
            >
              <Text style={{ color: colors.pageInk, fontWeight: "800", fontSize: 13 }}>
                {t(value === "7" ? "range7" : value === "30" ? "range30" : "rangeMonth")}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {range === "month" ? (
        <View style={styles.ranges}>
          <Pressable
            accessibilityRole="button"
            disabled={month <= birthMonth}
            onPress={() => setMonth(shiftMonth(month, -1))}
            hitSlop={8}
            style={styles.arrow}
          >
            <Text style={[styles.arrowText, { color: month <= birthMonth ? colors.muted : colors.primary }]}>‹</Text>
          </Pressable>
          <Text style={{ color: colors.ink, fontWeight: "800" }}>{monthLabel(month, locale)}</Text>
          <Pressable
            accessibilityRole="button"
            disabled={month >= thisMonth}
            onPress={() => setMonth(shiftMonth(month, 1))}
            hitSlop={8}
            style={styles.arrow}
          >
            <Text style={[styles.arrowText, { color: month >= thisMonth ? colors.muted : colors.primary }]}>›</Text>
          </Pressable>
        </View>
      ) : null}
      <InfoLine summary={summary} detail={note} />
      {width > 0 ? (
        <Bars
          width={width}
          locale={locale}
          axis={t(kind === "feed" ? "axisMl" : kind === "change" ? "axisCount" : "axisHours")}
          scale={
            kind === "feed"
              ? axisScale(Math.max(0, ...days.map((day) => day.ml)), [50, 100, 200, 500, 1000, 2000], 200)
              : kind === "change"
                ? axisScale(Math.max(0, ...days.map((day) => day.wet + day.poop)), [1, 2, 5, 10, 20], 2)
                : axisScale(Math.max(0, ...days.map((day) => day.hours)), [2, 4, 8, 12], 4)
          }
          labelEvery={labelEvery}
          onSelect={setPicked}
          days={days.map((day) => ({
            date: day.date,
            parts: kind === "feed" ? [day.ml] : kind === "change" ? [day.wet, day.poop] : [day.hours],
            colors: kind === "feed" ? [colors.feed] : kind === "change" ? [colors.diaper, colors.diaper] : [colors.sleep],
          }))}
        />
      ) : null}
      {pickedDay ? <Text style={{ color: colors.ink, fontWeight: "700" }}>{dayDetail(pickedDay, kind, locale, t)}</Text> : null}
      {kind === "change" ? (
        <View style={styles.legend}>
          <Text style={{ color: colors.diaper, fontWeight: "700" }}>{t("pee")}</Text>
          <Text style={{ color: colors.ink, fontWeight: "700" }}>{t("poop")}</Text>
        </View>
      ) : null}
    </View>
  );
}

function rangeAverage(
  days: ChartDay[],
  kind: "feed" | "change" | "sleep",
  locale: Locale,
  t: (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) => string,
): string | null {
  if (kind === "feed") {
    const used = days.filter((day) => day.ml > 0);
    if (used.length === 0) return null;
    const avg = used.reduce((sum, day) => sum + day.ml, 0) / used.length;
    return t("chartAvgMl", { value: trimNumber(avg) });
  }
  if (kind === "change") {
    const used = days.filter((day) => day.wet + day.poop > 0);
    if (used.length === 0) return null;
    const avg = used.reduce((sum, day) => sum + day.wet + day.poop, 0) / used.length;
    return t("chartAvgCount", { value: trimNumber(avg) });
  }
  const used = days.filter((day) => day.hours > 0);
  if (used.length === 0) return null;
  const avg = used.reduce((sum, day) => sum + day.hours, 0) / used.length;
  return t("chartAvgSleep", { value: formatClock(avg, locale) });
}

function trimNumber(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function formatClock(hours: number, locale: Locale): string {
  const total = Math.max(0, Math.round(hours * 60));
  const whole = Math.floor(total / 60);
  const minutes = total % 60;
  if (locale === "ko") {
    if (whole > 0 && minutes > 0) return `${whole}시간 ${minutes}분`;
    if (whole > 0) return `${whole}시간`;
    return `${minutes}분`;
  }
  if (whole > 0 && minutes > 0) return `${whole}h ${minutes}m`;
  if (whole > 0) return `${whole}h`;
  return `${minutes}m`;
}

function windowDates(range: Range, today: string, month: string, birthDate: string): string[] {
  let start = range === "month" ? `${month}-01` : addDays(today, range === "7" ? -7 : -29);
  let end = range === "7" ? addDays(today, -1) : today;
  if (range === "month") {
    const [year, monthNumber] = month.split("-").map(Number);
    const last = new Date(Date.UTC(year ?? 2000, monthNumber ?? 1, 0)).getUTCDate();
    end = `${month}-${String(last).padStart(2, "0")}`;
    if (end > today) end = today;
  }
  if (start < birthDate) start = birthDate;
  if (end < start) return [];
  const dates: string[] = [];
  for (let date = start; date <= end; date = addDays(date, 1)) dates.push(date);
  return dates;
}

function shiftMonth(month: string, delta: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  const next = new Date(Date.UTC(year ?? 2000, (monthNumber ?? 1) - 1 + delta, 1));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(month: string, locale: Locale): string {
  return new Date(parseIsoDate(`${month}-01`)).toLocaleDateString(locale === "ko" ? "ko-KR" : "en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function dayDetail(
  day: ChartDay,
  kind: "feed" | "change" | "sleep",
  locale: Locale,
  t: (key: Parameters<typeof translate>[1]) => string,
): string {
  const label = formatDay(day.date, locale);
  if (kind === "feed") return `${label} · ${Math.round(day.ml)} ml`;
  if (kind === "change") return `${label} · ${t("pee")} ${day.wet} · ${t("poop")} ${day.poop}`;
  const hours = Math.round(day.hours * 10) / 10;
  return `${label} · ${hours}`;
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
    top = Math.max(step * 2, Math.ceil(Math.max(max, 1) / step) * step);
  }
  const ticks: number[] = [];
  for (let value = 0; value <= top + step * 0.001; value += step) ticks.push(Math.round(value));
  return { top, ticks };
}

function Bars({
  width,
  locale,
  axis,
  scale,
  days,
  labelEvery,
  onSelect,
}: {
  width: number;
  locale: Locale;
  axis: string;
  scale: { top: number; ticks: number[] };
  days: { date: string; parts: number[]; colors: string[] }[];
  labelEvery: number;
  onSelect: (date: string) => void;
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
        const showLabel = labelEvery <= 1 || index % labelEvery === 0 || index === days.length - 1;
        return (
          <G key={day.date} onPress={() => onSelect(day.date)}>
            <Rect
              x={PAD.left + slot * index}
              y={PAD.top}
              width={slot}
              height={innerH}
              fill="transparent"
              onPress={() => onSelect(day.date)}
            />
            {day.parts.map((part, partIndex) => {
              const height = (part / Math.max(scale.top, 1)) * innerH;
              const y = PAD.top + innerH - stacked - height;
              stacked += height;
              return (
                <Rect
                  key={partIndex}
                  x={x}
                  y={y}
                  width={barW}
                  height={Math.max(part > 0 ? 2 : 0, height)}
                  fill={day.colors[partIndex]}
                  onPress={() => onSelect(day.date)}
                />
              );
            })}
            {showLabel ? (
              <SvgText
                x={PAD.left + slot * index + slot / 2}
                y={HEIGHT - 4}
                fill={colors.muted}
                fontSize={10}
                textAnchor="middle"
              >
                {String(Number(day.date.slice(8)))}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

const styles = StyleSheet.create({
  block: { gap: 8 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  title: { fontSize: 18, fontWeight: "800", flex: 1 },
  legend: { flexDirection: "row", gap: 12 },
  ranges: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  range: { flex: 1, minHeight: 36, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  arrow: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  arrowText: { fontSize: 32, lineHeight: 36, fontWeight: "800" },
});

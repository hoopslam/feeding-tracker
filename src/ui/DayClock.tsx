import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path, Text as SvgText } from "react-native-svg";

import { addDays, localDateKey, localDayIsoRange, todayDateKey } from "@/domain/dates";
import { clipToLocalDay } from "@/domain/sleep";
import type { Diaper, Feed, Sleep } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { formatDay } from "@/i18n/format";
import { useColors } from "@/ui/theme";
import { Muted } from "@/ui/ui";

const SIZE = 280;

export function DayClock({
  date,
  onDate,
  feeds,
  diapers,
  sleeps,
  now,
  locale,
}: {
  date: string;
  onDate: (date: string) => void;
  feeds: readonly Feed[];
  diapers: readonly Diaper[];
  sleeps: readonly Sleep[];
  now: number;
  locale: Locale;
}) {
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const today = todayDateKey(new Date(now));
  const [calendar, setCalendar] = useState(false);
  const marked = useMemo(() => markedDays(feeds, diapers, sleeps, now), [feeds, diapers, sleeps, now]);
  const { startIso, endIso } = localDayIsoRange(date);
  const dayStart = Date.parse(startIso);
  const dayEnd = Date.parse(endIso);
  const span = Math.max(1, dayEnd - dayStart);
  const fraction = (ms: number) => (ms - dayStart) / span;
  const [width, setWidth] = useState(0);
  const cx = SIZE / 2;
  const cy = SIZE / 2;
  const feedR = 108;
  const diaperR = 84;
  const sleepR = 60;

  const feedArcs: { id: string; fromMs: number; toMs: number }[] = [];
  const feedDots: { id: string; at: number }[] = [];
  for (const feed of feeds) {
    if (feed.deletedAt != null) continue;
    const end = recordedEndMs(feed.startedAt, feed.endedAt, now);
    if (end == null) {
      if (localDateKey(feed.startedAt) === date) feedDots.push({ id: feed.id, at: Date.parse(feed.startedAt) });
      continue;
    }
    const clip = clipToLocalDay(feed.startedAt, new Date(end).toISOString(), date, now);
    if (clip) feedArcs.push({ id: feed.id, ...clip });
  }
  const diaperMarks = diapers.filter((row) => row.deletedAt == null && localDateKey(row.at) === date);
  const sleepArcs = sleeps
    .filter((row) => row.deletedAt == null)
    .map((row) => clipToLocalDay(row.startedAt, row.endedAt, date, now))
    .filter((row): row is { fromMs: number; toMs: number } => row != null);
  const empty = feedArcs.length === 0 && feedDots.length === 0 && diaperMarks.length === 0 && sleepArcs.length === 0;

  return (
    <View style={styles.block}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("chooseDate")}
        onPress={() => setCalendar((open) => !open)}
        style={styles.dateButton}
      >
        <Text style={{ color: colors.ink, fontWeight: "800", fontSize: 18 }}>{formatDay(date, locale)}</Text>
      </Pressable>
      {calendar ? (
        <MonthCalendar
          selected={date}
          today={today}
          marked={marked}
          locale={locale}
          onSelect={(next) => {
            onDate(next);
            setCalendar(false);
          }}
        />
      ) : null}
      <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        <Svg width={width || SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          <Circle cx={cx} cy={cy} r={feedR} stroke={colors.line} fill="none" />
          <Circle cx={cx} cy={cy} r={diaperR} stroke={colors.line} fill="none" />
          <Circle cx={cx} cy={cy} r={sleepR} stroke={colors.line} fill="none" />
          {[0, 6, 12, 18].map((hour) => {
            const point = polar(cx, cy, feedR + 16, hour / 24);
            return (
              <SvgText key={hour} x={point.x} y={point.y + 4} fill={colors.ink} fontSize={12} fontWeight="700" textAnchor="middle">
                {String(hour).padStart(2, "0")}
              </SvgText>
            );
          })}
          {sleepArcs.map((arc) => (
            <Path
              key={`${arc.fromMs}-${arc.toMs}`}
              d={ringArc(cx, cy, sleepR, fraction(arc.fromMs), fraction(arc.toMs))}
              stroke={colors.sleep}
              strokeWidth={8}
              strokeOpacity={0.85}
              fill="none"
              strokeLinecap="round"
            />
          ))}
          {feedArcs.map((arc) => (
            <Path
              key={arc.id}
              d={ringArc(cx, cy, feedR, fraction(arc.fromMs), fraction(arc.toMs))}
              stroke={colors.feeding}
              strokeWidth={8}
              strokeOpacity={0.85}
              fill="none"
              strokeLinecap="round"
            />
          ))}
          {feedDots.map((dot) => {
            const point = polar(cx, cy, feedR, fraction(dot.at));
            return <Circle key={dot.id} cx={point.x} cy={point.y} r={5} fill={colors.feeding} />;
          })}
          {diaperMarks.map((row) => {
            const point = polar(cx, cy, diaperR, fraction(Date.parse(row.at)));
            if (row.kind === "pee") {
              return <Circle key={row.id} cx={point.x} cy={point.y} r={5} stroke={colors.diaper} strokeWidth={2} fill={colors.card} />;
            }
            if (row.kind === "both") {
              return (
                <Circle key={row.id} cx={point.x} cy={point.y} r={5} fill={colors.diaper} stroke={colors.ink} strokeWidth={1.5} />
              );
            }
            return <Circle key={row.id} cx={point.x} cy={point.y} r={5} fill={colors.diaper} />;
          })}
        </Svg>
      </View>
      <View style={styles.legend}>
        <Legend color={colors.feeding} label={t("homeFeed")} bar />
        <Legend color={colors.diaper} label={t("pee")} open />
        <Legend color={colors.diaper} label={t("poop")} />
        <Legend color={colors.diaper} label={t("mixed")} ring />
        <Legend color={colors.sleep} label={t("homeSleep")} bar />
      </View>
      {empty ? <Muted>{t("clockEmpty")}</Muted> : null}
    </View>
  );
}

function recordedEndMs(startedAt: string, endedAt: string | null, nowMs: number): number | null {
  const start = Date.parse(startedAt);
  if (!Number.isFinite(start)) return null;
  if (endedAt == null) return nowMs >= start ? nowMs : null;
  if (endedAt === startedAt) return null;
  const end = Date.parse(endedAt);
  if (!Number.isFinite(end) || end <= start) return null;
  return end;
}

function addSpan(days: Set<string>, startedAt: string, endMs: number): void {
  let cursor = localDateKey(startedAt);
  const endKey = localDateKey(new Date(endMs).toISOString());
  for (let guard = 0; cursor <= endKey && guard < 800; guard += 1) {
    days.add(cursor);
    cursor = addDays(cursor, 1);
  }
}

function markedDays(
  feeds: readonly Feed[],
  diapers: readonly Diaper[],
  sleeps: readonly Sleep[],
  nowMs: number,
): Set<string> {
  const days = new Set<string>();
  for (const feed of feeds) {
    if (feed.deletedAt != null) continue;
    const end = recordedEndMs(feed.startedAt, feed.endedAt, nowMs);
    if (end == null) days.add(localDateKey(feed.startedAt));
    else addSpan(days, feed.startedAt, end);
  }
  for (const diaper of diapers) {
    if (diaper.deletedAt == null) days.add(localDateKey(diaper.at));
  }
  for (const sleep of sleeps) {
    if (sleep.deletedAt != null) continue;
    const end = recordedEndMs(sleep.startedAt, sleep.endedAt, nowMs);
    if (end == null) days.add(localDateKey(sleep.startedAt));
    else addSpan(days, sleep.startedAt, end);
  }
  return days;
}

function MonthCalendar({
  selected,
  today,
  marked,
  locale,
  onSelect,
}: {
  selected: string;
  today: string;
  marked: Set<string>;
  locale: Locale;
  onSelect: (date: string) => void;
}) {
  const colors = useColors();
  const [monthKey, setMonthKey] = useState(selected.slice(0, 7));
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7)) - 1;
  const weekStart = locale === "ko" ? 1 : 0;
  const labels = locale === "ko" ? ["월", "화", "수", "목", "금", "토", "일"] : ["S", "M", "T", "W", "T", "F", "S"];
  const first = new Date(year, month, 1);
  const pad = (first.getDay() - weekStart + 7) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  const cells: Array<string | null> = [...Array(pad).fill(null)];
  for (let day = 1; day <= count; day += 1) {
    cells.push(`${monthKey}-${String(day).padStart(2, "0")}`);
  }
  const title = first.toLocaleDateString(locale === "ko" ? "ko-KR" : "en-US", { month: "long", year: "numeric" });
  const currentMonth = today.slice(0, 7);
  return (
    <View style={[styles.calendar, { borderColor: colors.line, backgroundColor: colors.card }]}>
      <View style={styles.monthNav}>
        <Pressable accessibilityRole="button" onPress={() => setMonthKey(shiftMonth(monthKey, -1))} style={styles.navButton}>
          <Text style={{ color: colors.primary, fontWeight: "800" }}>‹</Text>
        </Pressable>
        <Text style={{ color: colors.ink, fontWeight: "800" }}>{title}</Text>
        <Pressable
          accessibilityRole="button"
          disabled={monthKey >= currentMonth}
          onPress={() => setMonthKey(shiftMonth(monthKey, 1))}
          style={styles.navButton}
        >
          <Text style={{ color: monthKey >= currentMonth ? colors.muted : colors.primary, fontWeight: "800" }}>›</Text>
        </Pressable>
      </View>
      <View style={styles.week}>
        {labels.map((label, index) => (
          <Text key={`${label}-${index}`} style={[styles.weekDay, { color: colors.muted }]}>
            {label}
          </Text>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((key, index) => {
          if (!key) return <View key={`blank-${index}`} style={styles.day} />;
          const future = key > today;
          const chosen = key === selected;
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              disabled={future}
              onPress={() => onSelect(key)}
              style={[styles.day, chosen ? { backgroundColor: colors.primary, borderRadius: 16 } : null]}
            >
              <Text style={{ color: future ? colors.muted : chosen ? colors.onAccent : colors.ink, fontWeight: "700" }}>
                {Number(key.slice(8))}
              </Text>
              {marked.has(key) ? (
                <View style={[styles.dot, { backgroundColor: chosen ? colors.onAccent : colors.feeding }]} />
              ) : (
                <View style={styles.dot} />
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function shiftMonth(monthKey: string, delta: number): string {
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7)) - 1 + delta;
  const date = new Date(year, month, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function Legend({ color, label, open = false, ring = false, bar = false }: { color: string; label: string; open?: boolean; ring?: boolean; bar?: boolean }) {
  const colors = useColors();
  return (
    <View style={styles.legendItem}>
      <View
        style={{
          width: bar ? 16 : 10,
          height: bar ? 6 : 10,
          borderRadius: bar ? 3 : 5,
          backgroundColor: open ? "transparent" : color,
          borderWidth: open || ring ? 2 : 0,
          borderColor: ring ? colors.ink : color,
        }}
      />
      <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

function polar(cx: number, cy: number, radius: number, fraction: number): { x: number; y: number } {
  const angle = fraction * Math.PI * 2 - Math.PI / 2;
  return { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
}

function ringArc(cx: number, cy: number, radius: number, start: number, end: number): string {
  const from = Math.max(0, Math.min(1, start));
  const to = Math.max(from, Math.min(1, end));
  if (to - from >= 0.999) {
    const a = polar(cx, cy, radius, 0);
    const b = polar(cx, cy, radius, 0.5);
    return `M ${a.x} ${a.y} A ${radius} ${radius} 0 1 1 ${b.x} ${b.y} A ${radius} ${radius} 0 1 1 ${a.x} ${a.y}`;
  }
  const a = polar(cx, cy, radius, from);
  const b = polar(cx, cy, radius, to);
  const large = to - from > 0.5 ? 1 : 0;
  return `M ${a.x} ${a.y} A ${radius} ${radius} 0 ${large} 1 ${b.x} ${b.y}`;
}

const styles = StyleSheet.create({
  block: { gap: 8 },
  dateButton: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  navButton: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  calendar: { borderWidth: 1, borderRadius: 16, padding: 8, gap: 4 },
  monthNav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  week: { flexDirection: "row" },
  weekDay: { flex: 1, textAlign: "center", fontSize: 12, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  day: { width: "14.28%", minHeight: 40, alignItems: "center", justifyContent: "center" },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 2 },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4 },
});

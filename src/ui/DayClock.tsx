import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Text as SvgText } from "react-native-svg";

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

  const feedMarks = feeds.filter((row) => row.deletedAt == null && localDateKey(row.startedAt) === date);
  const diaperMarks = diapers.filter((row) => row.deletedAt == null && localDateKey(row.at) === date);
  const sleepArcs = sleeps
    .filter((row) => row.deletedAt == null)
    .map((row) => clipToLocalDay(row.startedAt, row.endedAt, date, now))
    .filter((row): row is { fromMs: number; toMs: number } => row != null);
  const empty = feedMarks.length === 0 && diaperMarks.length === 0 && sleepArcs.length === 0;

  return (
    <View style={styles.block}>
      <View style={styles.nav}>
        <Pressable accessibilityRole="button" onPress={() => onDate(addDays(date, -1))} style={styles.navButton}>
          <Text style={{ color: colors.primary, fontWeight: "800" }}>{t("dayBefore")}</Text>
        </Pressable>
        <Text style={{ color: colors.ink, fontWeight: "800" }}>{formatDay(date, locale)}</Text>
        <Pressable
          accessibilityRole="button"
          disabled={date >= today}
          onPress={() => onDate(addDays(date, 1))}
          style={styles.navButton}
        >
          <Text style={{ color: date >= today ? colors.muted : colors.primary, fontWeight: "800" }}>{t("dayAfter")}</Text>
        </Pressable>
      </View>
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
          {feedMarks.map((feed) => {
            const point = polar(cx, cy, feedR, fraction(Date.parse(feed.startedAt)));
            return feed.kind === "bottle" ? (
              <Circle key={feed.id} cx={point.x} cy={point.y} r={5} fill={colors.feeding} />
            ) : (
              <Line
                key={feed.id}
                x1={point.x}
                y1={point.y - 7}
                x2={point.x}
                y2={point.y + 7}
                stroke={colors.feeding}
                strokeWidth={3}
                strokeLinecap="round"
              />
            );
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
        <Legend color={colors.feeding} label={t("homeFeed")} />
        <Legend color={colors.diaper} label={t("pee")} open />
        <Legend color={colors.diaper} label={t("poop")} />
        <Legend color={colors.diaper} label={t("mixed")} ring />
        <Legend color={colors.sleep} label={t("homeSleep")} bar />
      </View>
      {empty ? <Muted>{t("clockEmpty")}</Muted> : null}
    </View>
  );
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
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 },
  navButton: { minHeight: 44, justifyContent: "center", paddingHorizontal: 4 },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4 },
});

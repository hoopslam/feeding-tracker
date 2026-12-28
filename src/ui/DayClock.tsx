import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { addDays, todayDateKey } from "@/domain/dates";
import { dayMarks, loggedDays } from "@/domain/dayMarks";
import { formatDayHeading } from "@/i18n/format";
import { useLog } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { ChartText } from "@/ui/ChartText";
import { IconButton } from "@/ui/controls";
import { ChevronLeftIcon, ChevronRightIcon } from "@/ui/icons";
import { Card } from "@/ui/layout";
import { Legend } from "@/ui/Legend";
import { MonthCalendar } from "@/ui/MonthCalendar";
import { Muted, Text } from "@/ui/text";
import { radius, TOUCH, useColors } from "@/ui/theme";
import { useMinute } from "@/ui/useNow";

const SIZE = 280;
const CENTER = SIZE / 2;
const RING = { feed: 108, change: 84, sleep: 60, hours: 126 };
/** A round line cap draws an arc this short as a dot. */
const DOT = 0.0001;

/** One day around a clock face: feeds outside, changes in the middle, sleep inside. */
export function DayClock() {
  const all = useLog();
  const { locale, trackSleep } = useSettings();
  const log = useMemo(() => (trackSleep ? all : { ...all, sleeps: [] }), [all, trackSleep]);
  const colors = useColors();
  const t = useT();
  const now = useMinute();
  const today = todayDateKey(new Date(now));
  /** Null follows today, also past midnight. */
  const [picked, setPicked] = useState<string | null>(null);
  const [calendar, setCalendar] = useState(false);
  const logged = useMemo(() => loggedDays(log), [log]);
  const day = picked ?? today;
  const marks = dayMarks(log, day, now);
  const show = (next: string) => setPicked(next === today ? null : next);
  const summary = [
    `${t("feed")} ${marks.feeds.length}`,
    `${t("change")} ${marks.changes.length}`,
    trackSleep ? `${t("sleep")} ${marks.sleeps.length}` : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <Card>
      <Text variant="heading" accessibilityRole="header">
        {t("dayClock")}
      </Text>
      <View style={styles.row}>
        <IconButton label={t("previousDay")} onPress={() => show(addDays(day, -1))}>
          <ChevronLeftIcon color={colors.text} />
        </IconButton>
        <Pressable
          accessibilityRole="button"
          accessibilityHint={t("chooseDate")}
          accessibilityState={{ expanded: calendar }}
          onPress={() => setCalendar(!calendar)}
          style={styles.date}
        >
          <Text variant="strong">{formatDayHeading(day, today, locale)}</Text>
        </Pressable>
        <IconButton label={t("nextDay")} disabled={day >= today} onPress={() => show(addDays(day, 1))}>
          <ChevronRightIcon color={colors.text} />
        </IconButton>
      </View>
      {calendar ? (
        <MonthCalendar
          selected={day}
          today={today}
          marked={logged}
          onSelect={(next) => {
            show(next);
            setCalendar(false);
          }}
        />
      ) : null}
      <View accessible accessibilityRole="image" accessibilityLabel={summary} style={styles.clock}>
        <Svg width={SIZE} height={SIZE}>
          {[RING.feed, RING.change, ...(trackSleep ? [RING.sleep] : [])].map((ring) => (
            <Circle key={ring} cx={CENTER} cy={CENTER} r={ring} stroke={colors.border} strokeWidth={10} fill="none" />
          ))}
          {[0, 6, 12, 18].map((hour) => {
            const { x, y } = polar(RING.hours, hour / 24);
            return (
              <ChartText key={hour} x={x} y={y + 4} textAnchor="middle">
                {hour}
              </ChartText>
            );
          })}
          {marks.sleeps.map((span) => (
            <Arc key={span.id} ring={RING.sleep} from={span.from} to={span.to} color={colors.sleepText} />
          ))}
          {marks.feeds.map((span) => (
            <Arc key={span.id} ring={RING.feed} from={span.from} to={span.to} color={colors.feedText} />
          ))}
          {marks.changes.map((mark) => {
            const { x, y } = polar(RING.change, mark.at);
            return (
              <Circle
                key={mark.id}
                cx={x}
                cy={y}
                r={5}
                stroke={mark.kind === "both" ? colors.text : colors.changeText}
                strokeWidth={2}
                fill={mark.kind === "pee" ? colors.surface : colors.changeText}
              />
            );
          })}
        </Svg>
      </View>
      <Legend
        items={[
          { label: t("feed"), mark: { backgroundColor: colors.feedText } },
          ...(trackSleep ? [{ label: t("sleep"), mark: { backgroundColor: colors.sleepText } }] : []),
          { label: t("pee"), mark: [styles.ring, { borderColor: colors.changeText }] },
          { label: t("poop"), mark: { backgroundColor: colors.changeText } },
          { label: t("both"), mark: [styles.ring, { backgroundColor: colors.changeText, borderColor: colors.text }] },
        ]}
      />
      {logged.has(day) ? null : <Muted>{t("nothingThisDay")}</Muted>}
    </Card>
  );
}

function Arc({ ring, from, to, color }: { ring: number; from: number; to: number; color: string }) {
  // A full circle has no arc: its two ends are the same point.
  const end = Math.min(Math.max(to, from + DOT), from + 0.9999);
  const a = polar(ring, from);
  const b = polar(ring, end);
  const large = end - from > 0.5 ? 1 : 0;
  return (
    <Path
      d={`M ${a.x} ${a.y} A ${ring} ${ring} 0 ${large} 1 ${b.x} ${b.y}`}
      stroke={color}
      strokeWidth={9}
      strokeLinecap="round"
      fill="none"
    />
  );
}

/** Midnight is at the top and noon at the bottom. */
function polar(ring: number, fraction: number): { x: number; y: number } {
  const angle = fraction * Math.PI * 2 - Math.PI / 2;
  return { x: CENTER + ring * Math.cos(angle), y: CENTER + ring * Math.sin(angle) };
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  date: { flex: 1, minHeight: TOUCH, alignItems: "center", justifyContent: "center" },
  clock: { alignItems: "center" },
  ring: { borderWidth: 2, borderRadius: radius.round },
});

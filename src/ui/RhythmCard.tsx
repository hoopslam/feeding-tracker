import { memo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { addDays, todayDateKey } from "@/domain/dates";
import { dayMarks } from "@/domain/dayMarks";
import { dayTotals } from "@/domain/insights";
import type { ActivityLog } from "@/domain/session";
import type { Baby } from "@/domain/types";
import { formatHour, formatSpan, formatDay, formatDayHeading, formatWeekday } from "@/i18n/format";
import { useLog } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { IconButton } from "@/ui/controls";
import { ChevronLeftIcon, ChevronRightIcon } from "@/ui/icons";
import { Card } from "@/ui/layout";
import { Muted, Text } from "@/ui/text";
import { radius, space, TOUCH, useColors } from "@/ui/theme";
import { useMinute } from "@/ui/useNow";

const DAYS = 7;
const LABEL = 54;
const HOUR_LABEL = 44;
const HOURS = [0, 6, 12, 18, 24];
const KINDS = ["sleep", "feed", "change", "tummy"] as const;
type Kind = (typeof KINDS)[number];

/**
 * A week with each day as one bar from midnight to midnight, newest first. Stacked like this,
 * a habit shows as a column: the long sleep, the evening feeds.
 */
export function RhythmCard({ baby }: { baby: Baby }) {
  const log = useLog();
  const { locale, trackSleep, trackTummy } = useSettings();
  const colors = useColors();
  const t = useT();
  const now = useMinute();
  const today = todayDateKey(new Date(now));
  const [weeksBack, setWeeksBack] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [hidden, setHidden] = useState<readonly Kind[]>([]);
  const newest = addDays(today, -DAYS * weeksBack);
  const days = Array.from({ length: DAYS }, (_, index) => addDays(newest, -index)).filter((day) => day >= baby.birthDate);
  const kinds = KINDS.filter((kind) => (trackSleep || kind !== "sleep") && (trackTummy || kind !== "tummy"));
  const shown = kinds.filter((kind) => !hidden.includes(kind));
  const day = picked && days.includes(picked) ? picked : newest;
  const oldest = days[days.length - 1] ?? newest;
  const move = (by: number) => {
    setWeeksBack(weeksBack + by);
    setPicked(null);
  };
  const totals = dayTotals(log, day, now);
  const summary = [
    t("dayFeeds", { count: totals.feeds }),
    totals.bottleMl > 0 ? `${Math.round(totals.bottleMl)} ml` : null,
    t("dayChanges", { count: totals.changes }),
    trackSleep ? t("dayAsleep", { time: formatSpan(totals.sleepMs, locale) }) : null,
    trackTummy && totals.tummyMs > 0 ? t("dayTummy", { time: formatSpan(totals.tummyMs, locale) }) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Card>
      <View style={styles.head}>
        <View style={styles.fill}>
          <Text variant="heading" accessibilityRole="header">
            {t("rhythm")}
          </Text>
          <Muted>{weeksBack === 0 ? t("rhythmHint") : `${formatDay(oldest, locale)} – ${formatDay(newest, locale)}`}</Muted>
        </View>
        <IconButton label={t("weekBefore")} disabled={oldest <= baby.birthDate} onPress={() => move(1)}>
          <ChevronLeftIcon color={colors.text} />
        </IconButton>
        <IconButton label={t("weekAfter")} disabled={weeksBack === 0} onPress={() => move(-1)}>
          <ChevronRightIcon color={colors.text} />
        </IconButton>
      </View>
      <View style={styles.keys}>
        {kinds.map((kind) => (
          <Key
            key={kind}
            kind={kind}
            on={shown.includes(kind)}
            onPress={() => setHidden(hidden.includes(kind) ? hidden.filter((each) => each !== kind) : [...hidden, kind])}
          />
        ))}
      </View>
      <View>
        {days.map((each) => (
          <Pressable
            key={each}
            accessibilityRole="button"
            accessibilityLabel={formatDayHeading(each, today, locale)}
            accessibilityState={{ selected: each === day }}
            onPress={() => setPicked(each)}
            style={styles.row}
          >
            <Text
              variant="label"
              tone={each === day ? "text" : "textMuted"}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
              style={styles.dayLabel}
            >
              {each === today ? t("today") : formatWeekday(each, locale)}
            </Text>
            <DayBar log={log} day={each} now={each === today ? now : 0} shown={shown.join()} selected={each === day} />
          </Pressable>
        ))}
        <View style={styles.hours}>
          {HOURS.map((hour) => (
            <Text
              key={hour}
              variant="label"
              tone="textMuted"
              maxFontSizeMultiplier={1}
              style={[styles.hour, { left: `${(hour / 24) * 100}%` }]}
            >
              {formatHour(hour % 24, locale)}
            </Text>
          ))}
        </View>
      </View>
      <View accessible accessibilityLiveRegion="polite">
        <Text variant="strong">{formatDayHeading(day, today, locale)}</Text>
        <Muted>{summary}</Muted>
      </View>
    </Card>
  );
}

/** Sleep is a band, a feed a tall tick, a change a dot, and tummy time a triangle, so they differ in shape and not only in color. */
const DayBar = memo(function DayBar({
  log,
  day,
  now,
  shown,
  selected,
}: {
  log: ActivityLog;
  day: string;
  /** Zero for a day that is over, so it is not drawn again every minute. */
  now: number;
  shown: string;
  selected: boolean;
}) {
  const colors = useColors();
  const marks = dayMarks(log, day, now || Number.MAX_SAFE_INTEGER);
  const at = (fraction: number) => `${fraction * 100}%` as const;
  const start = new Date(now).setHours(0, 0, 0, 0);
  return (
    <View style={[styles.track, { backgroundColor: colors.border, borderColor: selected ? colors.textMuted : "transparent" }]}>
      {[0.25, 0.5, 0.75].map((line) => (
        <View key={line} style={[styles.line, { left: at(line), backgroundColor: colors.border }]} />
      ))}
      {shown.includes("sleep")
        ? marks.sleeps.map((span) => (
            <View
              key={span.id}
              style={[styles.sleep, { left: at(span.from), width: at(span.to - span.from), backgroundColor: colors.sleepMark }]}
            />
          ))
        : null}
      {shown.includes("feed")
        ? marks.feeds.map((span) => (
            <View
              key={span.id}
              style={[
                styles.feed,
                { left: at(span.from), width: at(span.to - span.from), backgroundColor: colors.feedMark, borderColor: colors.surface },
              ]}
            />
          ))
        : null}
      {shown.includes("change")
        ? marks.changes.map((mark) => (
            <View
              key={mark.id}
              style={[styles.change, { left: at(mark.at), backgroundColor: colors.changeMark, borderColor: colors.surface }]}
            />
          ))
        : null}
      {shown.includes("tummy")
        ? marks.tummies.map((span) => (
            <View key={span.id} style={[styles.tummy, { left: at((span.from + span.to) / 2) }]}>
              <Triangle size={14} fill={colors.tummyMark} edge={colors.surface} />
            </View>
          ))
        : null}
      {now ? <View style={[styles.now, { left: at((now - start) / 86_400_000), backgroundColor: colors.text }]} /> : null}
    </View>
  );
});

function Triangle({ size, fill, edge }: { size: number; fill: string; edge?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 14 14">
      <Path d="M7 1.5L13 13H1Z" fill={fill} stroke={edge ?? fill} strokeWidth={1} strokeLinejoin="round" />
    </Svg>
  );
}

/** A legend entry that also hides its marks. */
function Key({ kind, on, onPress }: { kind: Kind; on: boolean; onPress: () => void }) {
  const colors = useColors();
  const t = useT();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={t(kind)}
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={[styles.key, { backgroundColor: colors.control, opacity: on ? 1 : 0.45 }]}
    >
      {kind === "tummy" ? (
        <Triangle size={12} fill={colors.tummyMark} />
      ) : (
        <View style={[styles[`${kind}Key`], { backgroundColor: colors[`${kind}Mark`] }]} />
      )}
      <Text variant="label">{t(kind)}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { flexDirection: "row", alignItems: "flex-start" },
  keys: { flexDirection: "row", flexWrap: "wrap", gap: space.s },
  key: { minHeight: 36, flexDirection: "row", alignItems: "center", gap: space.s, borderRadius: radius.round, paddingHorizontal: space.m },
  sleepKey: { width: 16, height: 10, borderRadius: 3 },
  feedKey: { width: 4, height: 16, borderRadius: 2 },
  changeKey: { width: 9, height: 9, borderRadius: radius.round },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 3 },
  dayLabel: { width: LABEL },
  track: { flex: 1, height: 30, borderRadius: 6, borderWidth: 1, overflow: "hidden" },
  line: { position: "absolute", top: 0, bottom: 0, width: 1 },
  sleep: { position: "absolute", top: 5, bottom: 5, borderRadius: 4 },
  feed: { position: "absolute", top: 0, bottom: 0, minWidth: 6, borderRadius: 3, borderWidth: 1 },
  change: { position: "absolute", top: 9, width: 10, height: 10, marginLeft: -5, borderRadius: radius.round, borderWidth: 1 },
  tummy: { position: "absolute", bottom: 0, marginLeft: -7 },
  now: { position: "absolute", top: 0, bottom: 0, width: 2, marginLeft: -1 },
  hours: { height: 18, marginLeft: LABEL, minHeight: TOUCH / 2 },
  hour: { position: "absolute", width: HOUR_LABEL, marginLeft: -HOUR_LABEL / 2, textAlign: "center", fontSize: 11 },
});

import type { ComponentType } from "react";
import { StyleSheet, View } from "react-native";

import { addDays, todayDateKey } from "@/domain/dates";
import { busiestHours, longestSleep, soFar } from "@/domain/insights";
import type { Baby } from "@/domain/types";
import { formatDate, formatHour, formatNumber, formatSpan } from "@/i18n/format";
import { useLog } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { ClockIcon, MoonIcon, SleepIcon, SunIcon, type IconProps } from "@/ui/icons";
import { Card } from "@/ui/layout";
import { Muted, Text } from "@/ui/text";
import { radius, space, useColors } from "@/ui/theme";
import { useMinute } from "@/ui/useNow";
import { useWeek } from "@/ui/useWeek";

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
/** A smaller change in daily sleep is not worth a line. */
const SLEEP_CHANGE_MS = 20 * MINUTE_MS;

type Fact = { key: string; Icon: ComponentType<IconProps>; color: "feed" | "sleep"; big: string; text: string };

/** A few things the log shows that a list of entries does not. Left out until there is something to say. */
export function NoticedCard({ baby }: { baby: Baby }) {
  const log = useLog();
  const { locale, trackSleep } = useSettings();
  const colors = useColors();
  const t = useT();
  const now = useMinute();
  const { stats, before } = useWeek(baby);
  const today = todayDateKey(new Date(now));
  const span = (ms: number) => formatSpan(ms, locale);
  /** Neutral: longer or shorter, never better or worse. */
  const against = (ms: number | null, previous: number | null) => {
    if (ms == null || previous == null || Math.abs(ms - previous) < MINUTE_MS) return null;
    return t(ms > previous ? "longerThanBefore" : "shorterThanBefore", { amount: span(Math.abs(ms - previous)) });
  };

  const facts: Fact[] = [];
  if (stats.nightStretchMs != null) {
    const change = against(stats.nightStretchMs, before.nightStretchMs);
    facts.push({
      key: "night",
      Icon: MoonIcon,
      color: "feed",
      big: span(stats.nightStretchMs),
      text: [t("factNight"), change].filter(Boolean).join(" "),
    });
  }
  const busy = busiestHours(log, addDays(today, -7), addDays(today, -1));
  if (busy) {
    facts.push({
      key: "busy",
      Icon: ClockIcon,
      color: "feed",
      big: `${formatHour(busy.fromHour, locale)} – ${formatHour(busy.toHour, locale)}`,
      text: t("factBusy", { percent: Math.round(busy.share * 100) }),
    });
  }
  if (trackSleep) {
    const record = longestSleep(log, now);
    if (record) {
      facts.push({
        key: "record",
        Icon: SleepIcon,
        color: "sleep",
        big: span(record.ms),
        text: t("factLongestSleep", { date: formatDate(record.date, locale) }),
      });
    }
    const [slept, sleptBefore] = [stats.sleepMsPerDay, before.sleepMsPerDay];
    if (slept != null && sleptBefore != null && Math.abs(slept - sleptBefore) >= SLEEP_CHANGE_MS) {
      facts.push({
        key: "sleep",
        Icon: SunIcon,
        color: "sleep",
        big: `${slept > sleptBefore ? "+" : "−"}${span(Math.abs(slept - sleptBefore))}`,
        text: t("factSleepChange"),
      });
    }
  }
  if (facts.length === 0) return null;
  return (
    <Card>
      <Text variant="heading" accessibilityRole="header">
        {t("noticed")}
      </Text>
      {facts.map(({ key, Icon, color, big, text }) => (
        <View key={key} accessible style={styles.fact}>
          <View style={[styles.icon, { backgroundColor: colors[color] }]}>
            <Icon color={colors.onAccent} size={20} />
          </View>
          <View style={styles.fill}>
            <Text variant="heading" tabular>
              {big}
            </Text>
            <Muted>{text}</Muted>
          </View>
        </View>
      ))}
    </Card>
  );
}

/** Everything since the first entry, in numbers worth telling someone about. */
export function SoFarCard() {
  const log = useLog();
  const { locale, trackSleep, trackTummy } = useSettings();
  const t = useT();
  const now = useMinute();
  const total = soFar(log, now);
  if (!total) return null;
  const whole = (value: number) => value.toLocaleString(locale === "ko" ? "ko-KR" : "en-US");
  const cells = [
    { label: t("soFarFeeds"), value: whole(total.feeds) },
    { label: t("soFarChanges"), value: whole(total.changes) },
    total.bottleMl > 0
      ? {
          label: t("soFarBottle"),
          value: total.bottleMl >= 1000 ? `${formatNumber(total.bottleMl / 1000)} L` : `${Math.round(total.bottleMl)} ml`,
        }
      : null,
    trackSleep && total.sleepMs > 0
      ? {
          label: t("soFarAsleep"),
          value: total.sleepMs >= 2 * DAY_MS ? t("days", { count: formatNumber(total.sleepMs / DAY_MS) }) : formatSpan(total.sleepMs, locale),
        }
      : null,
    trackTummy && total.tummyMs > 0 ? { label: t("soFarTummy"), value: formatSpan(total.tummyMs, locale) } : null,
  ].filter((cell) => cell != null);
  return (
    <Card>
      <View>
        <Text variant="heading" accessibilityRole="header">
          {t("soFar")}
        </Text>
        <Muted>{t("soFarSince", { date: formatDate(total.since, locale) })}</Muted>
      </View>
      <View style={styles.cells}>
        {cells.map(({ label, value }) => (
          <View key={label} accessible style={styles.cell}>
            <Text variant="title" tabular numberOfLines={1} adjustsFontSizeToFit>
              {value}
            </Text>
            <Muted>{label}</Muted>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  fact: { flexDirection: "row", alignItems: "center", gap: space.m },
  icon: { width: 40, height: 40, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
  cells: { flexDirection: "row", flexWrap: "wrap", rowGap: space.m },
  cell: { flexBasis: "50%" },
});

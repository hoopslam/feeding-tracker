import { Text } from "@/ui/ui";
import { memo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import type { ActivityItem } from "@/data/repository";
import { addDays, localDateKey } from "@/domain/dates";
import { bottleDurationMs, breastElapsedMs, endingSide, sideTotalsMs } from "@/domain/feeds";
import type { Diaper, Feed, Sleep } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { formatClock, formatDay, formatMinutes } from "@/i18n/format";
import { BottleIcon, DiaperIcon, EllipsisIcon, SleepIcon } from "@/ui/icons";
import { useColors } from "@/ui/theme";

export const ACTIVITY_BODY_HEIGHT = 48;
export const ACTIVITY_SINCE_HEIGHT = 56;
export const ACTIVITY_GAP_HEIGHT = 32;
export const ACTIVITY_DATE_HEIGHT = 28;

export function activityBlockHeight(at: string, newerAt: string | undefined, gaps: boolean): number {
  let height = ACTIVITY_BODY_HEIGHT;
  if (!newerAt || localDateKey(newerAt) !== localDateKey(at)) height += ACTIVITY_DATE_HEIGHT;
  if (gaps && !newerAt) height += ACTIVITY_SINCE_HEIGHT;
  if (gaps && newerAt) height += ACTIVITY_GAP_HEIGHT;
  return height;
}

export function activityLayouts(ats: readonly string[], gaps: boolean): { length: number; offset: number }[] {
  let offset = 0;
  return ats.map((at, index) => {
    const length = activityBlockHeight(at, index === 0 ? undefined : ats[index - 1], gaps);
    const row = { length, offset };
    offset += length;
    return row;
  });
}

export const ActivityRow = memo(function ActivityRow({
  item,
  now,
  locale,
  today,
  onOpen,
  newerAt,
  gaps,
  gapKind = "feed",
}: {
  item: ActivityItem;
  now: number;
  locale: Locale;
  today: string;
  onOpen: (path: string) => void;
  /** Start of the newer row. Absent on the newest row. */
  newerAt?: string;
  /** Typed lists show since-last and start-to-start gaps. Logs do not. */
  gaps: boolean;
  gapKind?: "feed" | "change" | "sleep";
}) {
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(locale, key, vars);
  const path =
    item.kind === "feed" ? `/feed/${item.feed.id}` : item.kind === "diaper" ? `/diaper/${item.diaper.id}` : `/sleep/${item.sleep.id}`;
  const detail =
    item.kind === "feed"
      ? feedDetail(item.feed, now, locale, t)
      : item.kind === "diaper"
        ? changeDetail(item.diaper, t)
        : sleepDetail(item.sleep, now, locale, t);
  const open = () => onOpen(path);
  const day = localDateKey(item.at);
  const showDate = !newerAt || localDateKey(newerAt) !== day;
  const since =
    gaps && !newerAt
      ? t(gapKind === "feed" ? "sinceLastFeed" : gapKind === "change" ? "sinceLastChange" : "sinceLastSleep", {
          gap: formatSpan(Math.max(0, now - Date.parse(item.at)), locale),
        })
      : null;
  const gap =
    gaps && newerAt ? formatSpan(Math.max(0, Date.parse(newerAt) - Date.parse(item.at)), locale) : null;
  const icon =
    item.kind === "feed" ? (
      item.feed.kind === "bottle" ? (
        <BottleIcon color={colors.feeding} size={22} />
      ) : (
        <Text style={[styles.badge, { color: colors.feeding }]}>{endingSide(item.feed) === "right" ? "R" : "L"}</Text>
      )
    ) : item.kind === "diaper" ? (
      <DiaperIcon color={colors.diaper} size={22} />
    ) : (
      <SleepIcon color={colors.sleep} size={22} />
    );

  return (
    <View>
      {gap ? (
        <View style={styles.gap}>
          <View style={styles.gapRail}>
            <View style={[styles.gapLine, { backgroundColor: colors.line }]} />
          </View>
          <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>
            {gap}
          </Text>
        </View>
      ) : null}
      {showDate ? (
        <View style={styles.date}>
          <View style={[styles.rule, { backgroundColor: colors.line }]} />
          <Text style={{ color: colors.ink, fontWeight: "800", fontSize: 13 }}>{dayLabel(day, today, locale, t)}</Text>
          <View style={[styles.rule, { backgroundColor: colors.line }]} />
        </View>
      ) : null}
      {since ? (
        <Text style={[styles.since, { color: colors.ink }]} numberOfLines={1}>
          {since}
        </Text>
      ) : null}
      <Pressable accessibilityRole="button" onPress={open} style={styles.body}>
        {icon}
        <Text style={{ color: colors.ink, fontWeight: "700" }}>{formatClock(item.at, locale)}</Text>
        <Text style={[styles.detail, { color: colors.muted }]} numberOfLines={1}>
          {detail}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t("edit")} onPress={open} hitSlop={8}>
          <EllipsisIcon color={colors.muted} />
        </Pressable>
      </Pressable>
    </View>
  );
});

function dayLabel(
  day: string,
  today: string,
  locale: Locale,
  t: (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) => string,
): string {
  if (day === today) return t("today");
  if (day === addDays(today, -1)) return t("yesterday");
  return formatDay(day, locale);
}

function formatSpan(ms: number, locale: Locale): string {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (locale === "ko") {
    if (hours > 0 && rest > 0) return `${hours}시간 ${rest}분`;
    if (hours > 0) return `${hours}시간`;
    return `${rest}분`;
  }
  if (hours > 0 && rest > 0) return `${hours}h ${rest}m`;
  if (hours > 0) return `${hours}h`;
  return `${rest}m`;
}

function changeDetail(row: Diaper, t: (key: Parameters<typeof translate>[1]) => string): string {
  if (row.kind === "both") return t("mixed");
  return t(row.kind);
}

function feedDetail(
  feed: Feed,
  now: number,
  locale: Locale,
  t: (key: Parameters<typeof translate>[1]) => string,
): string {
  if (feed.kind === "bottle") {
    const name = feed.bottleContents === "breast_milk" ? t("breastMilk") : t("formula");
    const duration = bottleDurationMs(feed, now);
    const length = duration == null ? "" : ` · ${formatMinutes(duration / 60_000, locale)}`;
    return `${name} ${feed.bottleMl ?? 0} ml${length}`;
  }
  if (feed.endedAt == null) return t("inProgress");
  const totals = sideTotalsMs(feed, now);
  const side = totals.right > totals.left ? t("right") : t("left");
  return `${side} ${formatMinutes(breastElapsedMs(feed, now) / 60_000, locale)}`;
}

function sleepDetail(
  sleep: Sleep,
  now: number,
  locale: Locale,
  t: (key: Parameters<typeof translate>[1]) => string,
): string {
  if (sleep.endedAt == null) return t("homeSleep");
  const minutes = Math.max(0, (Date.parse(sleep.endedAt) - Date.parse(sleep.startedAt)) / 60_000);
  return formatMinutes(minutes, locale);
}

const styles = StyleSheet.create({
  gap: { height: ACTIVITY_GAP_HEIGHT, flexDirection: "row", alignItems: "center", gap: 8 },
  gapRail: { width: 22, alignSelf: "stretch", alignItems: "center" },
  gapLine: { width: 1, flex: 1 },
  date: { height: ACTIVITY_DATE_HEIGHT, flexDirection: "row", alignItems: "center", gap: 8 },
  rule: { flex: 1, height: 1 },
  since: { height: ACTIVITY_SINCE_HEIGHT, fontSize: 26, lineHeight: 32, fontWeight: "800", paddingTop: 2, paddingBottom: 16 },
  body: { height: ACTIVITY_BODY_HEIGHT, flexDirection: "row", alignItems: "center", gap: 10 },
  badge: { width: 22, textAlign: "center", fontSize: 18, fontWeight: "800" },
  detail: { flex: 1 },
});

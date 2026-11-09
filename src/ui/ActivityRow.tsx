import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { ActivityItem } from "@/data/repository";
import { localDateKey } from "@/domain/dates";
import { bottleDurationMs, breastElapsedMs, sideTotalsMs } from "@/domain/feeds";
import type { Diaper, Feed, Sleep } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { formatClock, formatDay, formatMinutes } from "@/i18n/format";
import { BottleIcon, DiaperIcon, EllipsisIcon, SleepIcon } from "@/ui/icons";
import { useColors } from "@/ui/theme";

export const ACTIVITY_ROW_HEIGHT = 72;
export const ACTIVITY_LOG_HEIGHT = 52;

export const ActivityRow = memo(function ActivityRow({
  item,
  now,
  locale,
  today,
  onOpen,
  note = null,
}: {
  item: ActivityItem;
  now: number;
  locale: Locale;
  today: string;
  onOpen: (path: string) => void;
  /** Gap or since-last line. Logs pass null and omit it. */
  note?: string | null;
}) {
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const path =
    item.kind === "feed" ? `/feed/${item.feed.id}` : item.kind === "diaper" ? `/diaper/${item.diaper.id}` : `/sleep/${item.sleep.id}`;
  const detail =
    item.kind === "feed"
      ? feedDetail(item.feed, now, locale, t)
      : item.kind === "diaper"
        ? changeDetail(item.diaper, t)
        : sleepDetail(item.sleep, now, locale, t);
  const open = () => onOpen(path);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={open}
      style={[styles.row, { borderColor: colors.line, height: note == null ? ACTIVITY_LOG_HEIGHT : ACTIVITY_ROW_HEIGHT }]}
    >
      <View style={styles.top}>
        <View>
          <Text style={{ color: colors.ink, fontWeight: "700" }}>{whenLabel(item.at, today, locale)}</Text>
          {note == null ? null : (
            <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 16 }} numberOfLines={1}>
              {note}
            </Text>
          )}
        </View>
        <View style={styles.cluster}>
          {item.kind === "feed" ? (
            <BottleIcon color={colors.feeding} size={22} />
          ) : item.kind === "diaper" ? (
            <DiaperIcon color={colors.diaper} size={22} />
          ) : (
            <SleepIcon color={colors.sleep} size={22} />
          )}
          <Text style={[styles.detail, { color: colors.muted }]} numberOfLines={1}>
            {detail}
          </Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t("edit")} onPress={open} hitSlop={8}>
            <EllipsisIcon color={colors.muted} />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
});

export function rowGapNote(input: {
  index: number;
  at: string;
  newerAt?: string;
  now: number;
  locale: Locale;
  kind: "feed" | "change" | "sleep";
}): string {
  if (input.index === 0) {
    const ms = Math.max(0, input.now - Date.parse(input.at));
    const key = input.kind === "feed" ? "sinceLastFeed" : input.kind === "change" ? "sinceLastChange" : "sinceLastSleep";
    return translate(input.locale, key, { gap: formatSpan(ms, input.locale) });
  }
  const ms = Math.max(0, Date.parse(input.newerAt ?? input.at) - Date.parse(input.at));
  return formatSpan(ms, input.locale);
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

function whenLabel(iso: string, today: string, locale: Locale): string {
  const day = localDateKey(iso);
  const clock = formatClock(iso, locale);
  if (day === today) return clock;
  return `${formatDay(day, locale)} · ${clock}`;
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
  row: { borderBottomWidth: 1, justifyContent: "center", gap: 2 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  cluster: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 8 },
  detail: { flexShrink: 1, textAlign: "right" },
});

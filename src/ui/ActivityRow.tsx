import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { ActivityItem } from "@/data/repository";
import { localDateKey } from "@/domain/dates";
import { bottleDurationMs, breastElapsedMs, sideTotalsMs } from "@/domain/feeds";
import { sincePreviousLabel } from "@/domain/gap";
import type { Diaper, Feed, Sleep } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { formatClock, formatDay, formatMinutes, formatSince } from "@/i18n/format";
import { BottleIcon, DiaperIcon, EllipsisIcon, SleepIcon } from "@/ui/icons";
import { useColors } from "@/ui/theme";

export const ACTIVITY_ROW_HEIGHT = 96;

export const ActivityRow = memo(function ActivityRow({
  item,
  now,
  locale,
  today,
  onOpen,
}: {
  item: ActivityItem;
  now: number;
  locale: Locale;
  today: string;
  onOpen: (path: string) => void;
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
  const gap =
    item.kind === "sleep" ? null : sincePreviousLabel(locale, item.kind === "feed" ? "feed" : "change", item.previousAt, item.at);
  const open = () => onOpen(path);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={open}
      style={[styles.row, { borderColor: colors.line, height: ACTIVITY_ROW_HEIGHT }]}
    >
      <View style={styles.top}>
        <View>
          <Text style={{ color: colors.ink, fontWeight: "700" }}>{whenLabel(item.at, today, locale)}</Text>
          <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 16 }}>{agoLabel(item.at, now, locale)}</Text>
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
      <Text style={[styles.gap, { color: colors.muted }]} numberOfLines={1}>
        {gap ?? ""}
      </Text>
    </Pressable>
  );
});

function agoLabel(iso: string, now: number, locale: Locale): string {
  const ms = now - Date.parse(iso);
  if (!Number.isFinite(ms) || ms < 0) return "";
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 48) return formatSince(ms, locale);
  const days = Math.floor(hours / 24);
  if (locale === "ko") return `${days}일 전`;
  return days === 1 ? "1 day ago" : `${days} days ago`;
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
  gap: { fontSize: 12, lineHeight: 16 },
});

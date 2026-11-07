import { memo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { localDateKey } from "@/domain/dates";
import { breastElapsedMs, sideTotalsMs } from "@/domain/feeds";
import type { Diaper, Feed } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { formatClock, formatDay, formatMinutes } from "@/i18n/format";
import { BottleIcon, DiaperIcon, EllipsisIcon } from "@/ui/icons";
import { useColors } from "@/ui/theme";
import type { ActivityItem } from "@/ui/useHomeLog";

export const ACTIVITY_ROW_HEIGHT = 56;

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
  const feed = item.kind === "feed";
  const path = feed ? `/feed/${item.feed.id}` : `/diaper/${item.diaper.id}`;
  const detail = feed ? feedDetail(item.feed, now, locale, t) : changeDetail(item.diaper, t);
  const open = () => onOpen(path);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={open}
      style={[styles.row, { borderColor: colors.line, height: ACTIVITY_ROW_HEIGHT }]}
    >
      <Text style={{ color: colors.ink, fontWeight: "700" }}>{whenLabel(item.at, today, locale)}</Text>
      <View style={styles.cluster}>
        {feed ? <BottleIcon color={colors.feeding} size={22} /> : <DiaperIcon color={colors.diaper} size={22} />}
        <Text style={[styles.detail, { color: colors.muted }]} numberOfLines={1}>
          {detail}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t("edit")} onPress={open} hitSlop={8}>
          <EllipsisIcon color={colors.muted} />
        </Pressable>
      </View>
    </Pressable>
  );
});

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
    return `${name} ${feed.bottleMl ?? 0} ml`;
  }
  if (feed.endedAt == null) return t("inProgress");
  const totals = sideTotalsMs(feed, now);
  const side = totals.right > totals.left ? t("right") : t("left");
  return `${side} ${formatMinutes(breastElapsedMs(feed, now) / 60_000, locale)}`;
}

const styles = StyleSheet.create({
  row: {
    borderBottomWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  cluster: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 8 },
  detail: { flexShrink: 1, textAlign: "right" },
});

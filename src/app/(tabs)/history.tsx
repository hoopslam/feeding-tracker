import { useRouter } from "expo-router";
import { memo, useCallback } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { breastElapsedMs, sideTotalsMs } from "@/domain/feeds";
import { translate } from "@/i18n";
import { formatMinutes } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { BottleIcon, DiaperIcon } from "@/ui/icons";
import { useColors } from "@/ui/theme";
import { Disclaimer, Muted, Screen, Title } from "@/ui/ui";
import { dataStamp, usePagedActivity, type ActivityItem } from "@/ui/useHomeLog";
import { useNow } from "@/ui/useNow";

const ROW_HEIGHT = 56;

export default function HistoryScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const now = useNow(false);
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const babyId = app.baby?.id ?? "";
  const page = usePagedActivity(babyId, `${dataStamp(app.feeds)}|${dataStamp(app.diapers)}`);
  const openRow = useCallback((path: string) => {
    router.push(path);
  }, [router]);
  const renderItem = useCallback(
    ({ item }: { item: ActivityItem }) => (
      <HistoryRow item={item} now={now} locale={app.locale} onOpen={openRow} />
    ),
    [app.locale, now, openRow],
  );
  return (
    <Screen padBottom={false}>
      <FlatList
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        data={page.rows}
        keyExtractor={activityKey}
        renderItem={renderItem}
        getItemLayout={activityLayout}
        onEndReached={() => {
          if (page.hasMore) page.loadMore();
        }}
        onEndReachedThreshold={0.4}
        ListHeaderComponent={<Title>{t("tabHistory")}</Title>}
        ListEmptyComponent={<Muted>{t("historyEmpty")}</Muted>}
        ListFooterComponent={<Disclaimer text={t("disclaimerShort")} />}
      />
    </Screen>
  );
}

const HistoryRow = memo(function HistoryRow({
  item,
  now,
  locale,
  onOpen,
}: {
  item: ActivityItem;
  now: number;
  locale: "en" | "ko";
  onOpen: (path: string) => void;
}) {
  const colors = useColors();
  const label = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const feed = item.kind === "feed";
  const detail = feed
    ? item.feed.endedAt == null
      ? label("inProgress")
      : item.feed.kind === "bottle"
        ? `${item.feed.bottleContents === "breast_milk" ? label("breastMilk") : label("formula")} ${item.feed.bottleMl ?? 0} ml`
        : `${sideTotalsMs(item.feed, now).right > sideTotalsMs(item.feed, now).left ? label("right") : label("left")} ${formatMinutes(
            breastElapsedMs(item.feed, now) / 60_000,
            locale,
          )}`
    : item.diaper.kind === "both"
      ? label("mixed")
      : label(item.diaper.kind);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onOpen(feed ? `/feed/${item.feed.id}` : `/diaper/${item.diaper.id}`)}
      style={[styles.row, { borderColor: colors.line }]}
    >
      {feed ? <BottleIcon color={colors.feeding} size={22} /> : <DiaperIcon color={colors.diaper} size={22} />}
      <Text style={{ color: colors.muted, flex: 1 }} numberOfLines={1}>
        {detail}
      </Text>
    </Pressable>
  );
});

function activityKey(item: ActivityItem): string {
  return item.kind === "feed" ? item.feed.id : item.diaper.id;
}

function activityLayout(_data: ArrayLike<ActivityItem> | null | undefined, index: number) {
  return { length: ROW_HEIGHT, offset: ROW_HEIGHT * index, index };
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8 },
  row: { height: ROW_HEIGHT, borderBottomWidth: 1, flexDirection: "row", alignItems: "center", gap: 12 },
});

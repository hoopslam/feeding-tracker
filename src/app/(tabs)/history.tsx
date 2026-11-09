import { useRouter } from "expo-router";
import { useCallback } from "react";
import { FlatList, StyleSheet } from "react-native";

import { todayDateKey } from "@/domain/dates";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { ActivityRow, ACTIVITY_LOG_HEIGHT } from "@/ui/ActivityRow";
import { Disclaimer, Muted, Screen, Title } from "@/ui/ui";
import { dataStamp, usePagedActivity, type ActivityItem } from "@/ui/useHomeLog";
import { useCoarseNow } from "@/ui/useNow";

export default function HistoryScreen() {
  const app = useApp();
  const router = useRouter();
  const now = useCoarseNow();
  const today = todayDateKey(new Date(now));
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const babyId = app.baby?.id ?? "";
  const page = usePagedActivity(babyId, `${dataStamp(app.feeds)}|${dataStamp(app.diapers)}|${dataStamp(app.sleeps)}`);
  const openRow = useCallback((path: string) => {
    router.push(path);
  }, [router]);
  const renderItem = useCallback(
    ({ item }: { item: ActivityItem }) => (
      <ActivityRow item={item} now={now} locale={app.locale} today={today} onOpen={openRow} note={null} />
    ),
    [app.locale, now, openRow, today],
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

function activityKey(item: ActivityItem): string {
  return item.kind === "feed" ? item.feed.id : item.kind === "diaper" ? item.diaper.id : item.sleep.id;
}

function activityLayout(_data: ArrayLike<ActivityItem> | null | undefined, index: number) {
  return { length: ACTIVITY_LOG_HEIGHT, offset: ACTIVITY_LOG_HEIGHT * index, index };
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8 },
});

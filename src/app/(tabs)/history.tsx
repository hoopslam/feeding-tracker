import { useRouter } from "expo-router";
import { useCallback, useMemo } from "react";
import { FlatList, StyleSheet } from "react-native";

import { todayDateKey } from "@/domain/dates";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { ActivityRow, activityLayouts } from "@/ui/ActivityRow";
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
  const layouts = useMemo(() => activityLayouts(page.rows.map((item) => item.at), false), [page.rows]);
  const renderItem = useCallback(
    ({ item, index }: { item: ActivityItem; index: number }) => (
      <ActivityRow
        item={item}
        now={now}
        locale={app.locale}
        today={today}
        onOpen={openRow}
        newerAt={page.rows[index - 1]?.at}
        gaps={false}
      />
    ),
    [app.locale, now, openRow, page.rows, today],
  );
  return (
    <Screen padBottom={false}>
      <FlatList
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        data={page.rows}
        keyExtractor={activityKey}
        renderItem={renderItem}
        getItemLayout={(_data, index) => {
          const row = layouts[index];
          return row ? { length: row.length, offset: row.offset, index } : { length: 0, offset: 0, index };
        }}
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

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8 },
});

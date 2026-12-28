import { useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";

import { todayDateKey } from "@/domain/dates";
import { buildTimeline, type TimelineFilter } from "@/domain/timeline";
import { useLog } from "@/state/log";
import { useT } from "@/state/settings";
import { Button, Choice, IconButton } from "@/ui/controls";
import { CloseIcon, PlusIcon } from "@/ui/icons";
import { PILL_SPACE, Screen, TabHeader } from "@/ui/layout";
import { Muted } from "@/ui/text";
import { TimelineRow } from "@/ui/TimelineRow";
import { space, useColors } from "@/ui/theme";
import { useMinute } from "@/ui/useNow";

const PAGE_SIZE = 30;

export default function HistoryScreen() {
  const log = useLog();
  const router = useRouter();
  const colors = useColors();
  const t = useT();
  const today = todayDateKey(new Date(useMinute()));
  const [filter, setFilter] = useState<TimelineFilter>("all");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [adding, setAdding] = useState(false);
  const rows = useMemo(() => buildTimeline(log, filter), [log, filter]);
  const open = useCallback((path: string) => router.push(path), [router]);

  const add = (path: string) => {
    setAdding(false);
    router.push(path);
  };

  return (
    <Screen inTabs>
      <TabHeader
        title={t("tabLogs")}
        trailing={
          <IconButton bordered label={t(adding ? "close" : "addPast")} onPress={() => setAdding(!adding)}>
            {adding ? <CloseIcon color={colors.text} /> : <PlusIcon color={colors.text} />}
          </IconButton>
        }
      />
      <View style={styles.controls}>
        {adding ? (
          <>
            <Button label={t("pastFeed")} onPress={() => add("/feed/new")} />
            <Button label={t("pastChange")} onPress={() => add("/diaper/new")} />
            <Button label={t("pastSleep")} onPress={() => add("/sleep/new")} />
          </>
        ) : null}
        <Choice
          label={t("show")}
          value={filter}
          onChange={(next) => {
            setFilter(next);
            setLimit(PAGE_SIZE);
          }}
          options={[
            { value: "all", label: t("all") },
            { value: "feed", label: t("feed") },
            { value: "diaper", label: t("change") },
            { value: "sleep", label: t("sleep") },
          ]}
        />
      </View>
      <FlatList
        key={filter}
        style={styles.list}
        contentContainerStyle={styles.content}
        data={rows.slice(0, limit)}
        keyExtractor={(row) => row.id}
        renderItem={({ item }) => <TimelineRow row={item} today={today} onOpen={open} />}
        onEndReached={() => {
          if (limit < rows.length) setLimit(limit + PAGE_SIZE);
        }}
        onEndReachedThreshold={0.4}
        ListEmptyComponent={<Muted style={styles.empty}>{t("nothingYet")}</Muted>}
        ListFooterComponent={<Muted style={styles.footer}>{t("disclaimer")}</Muted>}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  controls: { paddingHorizontal: space.xl, paddingVertical: space.s, gap: space.s },
  list: { flex: 1 },
  content: { paddingHorizontal: space.xl, paddingBottom: PILL_SPACE },
  empty: { paddingVertical: space.xl },
  footer: { paddingTop: space.l },
});

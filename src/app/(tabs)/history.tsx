import { useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";

import { todayDateKey } from "@/domain/dates";
import { buildTimeline } from "@/domain/timeline";
import { useLog } from "@/state/log";
import { useT } from "@/state/settings";
import { Button, IconButton } from "@/ui/controls";
import { folderFill, folderMuted, FolderTabs, type FolderKind } from "@/ui/FolderTabs";
import { BottleIcon, CloseIcon, DiaperIcon, PlusIcon, SleepIcon } from "@/ui/icons";
import { PILL_SPACE, Screen, TabHeader } from "@/ui/layout";
import { Text } from "@/ui/text";
import { TimelineRow } from "@/ui/TimelineRow";
import { space, useColors } from "@/ui/theme";
import { useMinute } from "@/ui/useNow";

const PAGE_SIZE = 30;
const TABS: readonly FolderKind[] = ["all", "feed", "change", "sleep"];

export default function HistoryScreen() {
  const log = useLog();
  const router = useRouter();
  const colors = useColors();
  const t = useT();
  const today = todayDateKey(new Date(useMinute()));
  const [tab, setTab] = useState<FolderKind>("all");
  const muted = folderMuted(tab);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [adding, setAdding] = useState(false);
  const rows = useMemo(() => buildTimeline(log, tab === "change" ? "diaper" : tab), [log, tab]);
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
          <IconButton filled label={t(adding ? "close" : "addPast")} onPress={() => setAdding(!adding)}>
            {adding ? <CloseIcon color={colors.text} /> : <PlusIcon color={colors.text} />}
          </IconButton>
        }
      />
      {adding ? (
        <View style={styles.controls}>
          <Button label={t("pastFeed")} icon={(color) => <BottleIcon color={color} size={20} />} onPress={() => add("/feed/new")} />
          <Button label={t("pastChange")} icon={(color) => <DiaperIcon color={color} size={20} />} onPress={() => add("/diaper/new")} />
          <Button label={t("pastSleep")} icon={(color) => <SleepIcon color={color} size={20} />} onPress={() => add("/sleep/new")} />
        </View>
      ) : null}
      <View style={styles.folder}>
        <FolderTabs
          tabs={TABS}
          tab={tab}
          onTab={(next) => {
            setTab(next);
            setLimit(PAGE_SIZE);
          }}
        />
        <View style={[styles.panel, { backgroundColor: folderFill(colors, tab) }]}>
          <FlatList
            key={tab}
            style={styles.list}
            contentContainerStyle={styles.content}
            data={rows.slice(0, limit)}
            keyExtractor={(row) => row.id}
            renderItem={({ item }) => <TimelineRow row={item} today={today} muted={muted} onOpen={open} />}
            onEndReached={() => {
              if (limit < rows.length) setLimit(limit + PAGE_SIZE);
            }}
            onEndReachedThreshold={0.4}
            ListEmptyComponent={<Text variant="small" tone={muted} style={styles.empty}>{t("nothingYet")}</Text>}
            ListFooterComponent={<Text variant="small" tone={muted} style={styles.footer}>{t("disclaimer")}</Text>}
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  controls: { paddingHorizontal: space.xl, paddingVertical: space.s, gap: space.s },
  folder: { flex: 1, marginHorizontal: space.m, marginTop: space.xs },
  panel: { flex: 1 },
  list: { flex: 1 },
  content: { paddingHorizontal: space.s, paddingBottom: PILL_SPACE },
  empty: { paddingVertical: space.xl },
  footer: { paddingTop: space.l },
});

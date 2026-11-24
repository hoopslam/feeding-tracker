import { useRouter } from "expo-router";
import { useCallback, useMemo, useRef } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";

import { createId } from "@/data/id";
import { todayDateKey } from "@/domain/dates";
import { activeFeed, openBottle, stopFeed } from "@/domain/feeds";
import { activeSleep, startSleep } from "@/domain/sleep";
import type { Sleep } from "@/domain/types";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { ActivityRow, activityLayouts } from "@/ui/ActivityRow";
import { tapHaptic } from "@/ui/haptics";
import { SleepIcon } from "@/ui/icons";
import { useColors } from "@/ui/theme";
import { confirmAction, Muted, NavBar, Screen, Text } from "@/ui/ui";
import { dataStamp, usePagedSleeps } from "@/ui/useHomeLog";
import { useCoarseNow } from "@/ui/useNow";

export default function SleepPickScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const baby = app.baby;
  const busy = useRef(false);
  const now = useCoarseNow();
  const history = usePagedSleeps(baby?.id ?? "", dataStamp(app.sleeps));
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const openRow = useCallback((path: string) => {
    router.push(path);
  }, [router]);
  const layouts = useMemo(() => activityLayouts(history.rows.map((item) => item.startedAt), true), [history.rows]);
  const renderSleep = useCallback(
    ({ item, index }: { item: Sleep; index: number }) => (
      <ActivityRow
        item={{ kind: "sleep", at: item.startedAt, sleep: item }}
        now={now}
        locale={app.locale}
        today={todayDateKey(new Date(now))}
        onOpen={openRow}
        newerAt={history.rows[index - 1]?.startedAt}
        gaps
        gapKind="sleep"
      />
    ),
    [app.locale, history.rows, now, openRow],
  );
  if (!baby) return null;

  const begin = async () => {
    if (busy.current) return;
    const feeding = activeFeed(app.feeds) ?? openBottle(app.feeds);
    if (feeding) {
      const ok = await confirmAction(t("replaceTimerTitle"), t("replaceTimerBody"), t("replaceTimerYes"), t("cancel"));
      if (!ok) return;
    }
    busy.current = true;
    tapHaptic();
    try {
      const existing = activeSleep(app.sleeps);
      if (existing) {
        router.replace(`/sleep/${existing.id}`);
        return;
      }
      const nowIso = new Date().toISOString();
      const row = startSleep({
        id: createId(),
        householdId: app.householdId,
        babyId: baby.id,
        nowIso,
      });
      const ended: { kind: "feed"; row: ReturnType<typeof stopFeed> }[] = [];
      const breast = activeFeed(app.feeds);
      if (breast) {
        const stopped = stopFeed(breast, nowIso);
        if (stopped.endedAt) ended.push({ kind: "feed", row: stopped });
      }
      const bottle = openBottle(app.feeds);
      if (bottle && !breast && Date.parse(nowIso) >= Date.parse(bottle.startedAt)) {
        ended.push({
          kind: "feed",
          row: {
            ...bottle,
            endedAt: nowIso,
            bottleMl: bottle.bottleMl ?? 90,
            bottleContents: bottle.bottleContents ?? "formula",
            updatedAt: nowIso,
          },
        });
      }
      await app.persistBatch([...ended, { kind: "sleep", row }]);
      router.replace(`/sleep/${row.id}`);
    } finally {
      busy.current = false;
    }
  };

  return (
    <Screen>
      <NavBar title={t("homeSleep")} backLabel={t("back")} onBack={() => router.back()} />
      <FlatList
        data={history.rows}
        keyExtractor={(item) => item.id}
        renderItem={renderSleep}
        getItemLayout={(_data, index) => {
          const row = layouts[index];
          return row ? { length: row.length, offset: row.offset, index } : { length: 0, offset: 0, index };
        }}
        onEndReached={() => {
          if (history.hasMore) history.loadMore();
        }}
        onEndReachedThreshold={0.4}
        contentContainerStyle={styles.body}
        ListHeaderComponent={
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              onPress={() => void begin()}
              style={[styles.start, { backgroundColor: colors.sleep, borderColor: colors.sleep }]}
            >
              <SleepIcon color={colors.onFill} size={40} />
              <Text style={[styles.label, { color: colors.onAccent }]}>{t("startSleep")}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => router.push("/sleep/new")} style={styles.link}>
              <Text style={{ color: colors.ink, fontWeight: "800", fontSize: 16 }}>{t("addPastSleep")}</Text>
            </Pressable>
          </View>
        }
        ListEmptyComponent={<Muted>{t("sleepEmpty")}</Muted>}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, paddingBottom: 8 },
  header: { gap: 8, marginBottom: 8 },
  start: {
    minHeight: 108,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  label: { fontSize: 22, fontWeight: "800" },
  link: { minHeight: 48, alignItems: "center", justifyContent: "center" },
});

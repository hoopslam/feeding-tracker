import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";

import { createId } from "@/data/id";
import { todayDateKey } from "@/domain/dates";
import {
  activeFeed,
  latestBottleDefaults,
  openBottle,
  startBottleFeed,
  startBreastFeed,
  suggestedNextSide,
} from "@/domain/feeds";
import { activeSleep } from "@/domain/sleep";
import type { Feed, Side } from "@/domain/types";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { BottleIcon } from "@/ui/icons";
import { tapHaptic } from "@/ui/haptics";
import { useColors } from "@/ui/theme";
import { confirmAction, Muted, NavBar, Screen, Text } from "@/ui/ui";
import { dataStamp, usePagedFeeds } from "@/ui/useHomeLog";
import { ActivityRow, activityLayouts } from "@/ui/ActivityRow";
import { useCoarseNow } from "@/ui/useNow";

export default function FeedPickScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const baby = app.baby;
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(app.locale, key, vars);
  const nextSide = suggestedNextSide(app.feeds);
  const now = useCoarseNow();
  const history = usePagedFeeds(baby?.id ?? "", dataStamp(app.feeds));
  const busy = useRef(false);
  const checkedRunning = useRef(false);
  const openRow = useCallback((path: string) => {
    router.push(path);
  }, [router]);
  const layouts = useMemo(() => activityLayouts(history.rows.map((item) => item.startedAt), true), [history.rows]);
  const renderFeed = useCallback(
    ({ item, index }: { item: Feed; index: number }) => (
      <ActivityRow
        item={{ kind: "feed", at: item.startedAt, feed: item }}
        now={now}
        locale={app.locale}
        today={todayDateKey(new Date(now))}
        onOpen={openRow}
        newerAt={history.rows[index - 1]?.startedAt}
        gaps
        gapKind="feed"
      />
    ),
    [app.locale, history.rows, now, openRow],
  );

  useEffect(() => {
    if (checkedRunning.current) return;
    checkedRunning.current = true;
    const running = activeFeed(app.feeds);
    if (running) router.replace(`/feed/${running.id}`);
  }, [app.feeds, router]);

  if (!baby) return null;

  const startBottle = async () => {
    if (busy.current) return;
    const sleeping = activeSleep(app.sleeps);
    if (sleeping) {
      const ok = await confirmAction(t("replaceTimerTitle"), t("replaceTimerBody"), t("replaceTimerYes"), t("cancel"));
      if (!ok) return;
    }
    busy.current = true;
    tapHaptic();
    try {
      const existing = openBottle(app.feeds);
      if (existing) {
        router.replace(`/feed/${existing.id}`);
        return;
      }
      const defaults = latestBottleDefaults(app.feeds);
      const nowIso = new Date().toISOString();
      const feed = startBottleFeed({
        id: createId(),
        householdId: app.householdId,
        babyId: baby.id,
        nowIso,
        ml: defaults.ml,
        contents: defaults.contents,
      });
      const nowStop = new Date().toISOString();
      const sleepingNow = activeSleep(app.sleeps);
      const ended = sleepingNow ? [{ kind: "sleep" as const, row: { ...sleepingNow, endedAt: nowStop, updatedAt: nowStop } }] : [];
      await app.persistBatch([...ended, { kind: "feed", row: feed }]);
      router.replace(`/timer`);
    } finally {
      busy.current = false;
    }
  };

  const start = async (side: Side) => {
    if (busy.current) return;
    const sleeping = activeSleep(app.sleeps);
    if (sleeping) {
      const ok = await confirmAction(t("replaceTimerTitle"), t("replaceTimerBody"), t("replaceTimerYes"), t("cancel"));
      if (!ok) return;
    }
    busy.current = true;
    tapHaptic();
    try {
      const running = activeFeed(app.feeds);
      if (running) {
        router.replace(`/feed/${running.id}`);
        return;
      }
      const nowIso = new Date().toISOString();
      const feed = startBreastFeed({
        id: createId(),
        householdId: app.householdId,
        babyId: baby.id,
        side,
        nowIso,
      });
      const nowStop = new Date().toISOString();
      const sleepingNow = activeSleep(app.sleeps);
      const ended = sleepingNow ? [{ kind: "sleep" as const, row: { ...sleepingNow, endedAt: nowStop, updatedAt: nowStop } }] : [];
      await app.persistBatch([...ended, { kind: "feed", row: feed }]);
      router.back();
    } finally {
      busy.current = false;
    }
  };

  return (
    <Screen>
      <NavBar title={t("homeFeed")} backLabel={t("back")} onBack={() => router.back()} />
      <FlatList
        data={history.rows}
        keyExtractor={(item) => item.id}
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
        {nextSide ? (
          <Text style={[styles.next, { color: colors.feed }]}>
            {t("nextSide", { side: t(nextSide) })}
          </Text>
        ) : null}
        <View style={styles.row}>
          <SideButton
            label={t("left")}
            hint={nextSide === "left" ? t("nextSide", { side: t("left") }) : null}
            fill={nextSide === "left" ? colors.feed : colors.card}
            color={nextSide === "left" ? colors.feedStrong : colors.ink}
            onPress={() => void start("left")}
          />
          <SideButton
            label={t("right")}
            hint={nextSide === "right" ? t("nextSide", { side: t("right") }) : null}
            fill={nextSide === "right" ? colors.feed : colors.card}
            color={nextSide === "right" ? colors.feedStrong : colors.ink}
            onPress={() => void start("right")}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("bottle")}
          onPress={() => void startBottle()}
          style={({ pressed }) => [
            styles.bottle,
            { backgroundColor: colors.feed, borderColor: colors.line, opacity: pressed ? 0.88 : 1 },
          ]}
        >
          <BottleIcon color={colors.onFill} size={40} />
          <Text style={[styles.bottleText, { color: colors.onAccent }]}>{t("bottle")}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            tapHaptic();
            router.replace("/feed/new");
          }}
          style={styles.link}
        >
          <Text style={{ color: colors.ink, fontWeight: "800", fontSize: 16 }}>{t("addPast")}</Text>
        </Pressable>
        <Muted>{t("latestActivity")}</Muted>
          </View>
        }
        renderItem={renderFeed}
      />
    </Screen>
  );
}

function SideButton({
  label,
  hint,
  fill,
  color,
  onPress,
}: {
  label: string;
  hint: string | null;
  fill: string;
  color: string;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.side,
        { backgroundColor: fill, borderColor: colors.line, opacity: pressed ? 0.88 : 1 },
      ]}
    >
      <Text style={[styles.sideText, { color }]}>{label}</Text>
      {hint ? <Text style={[styles.hint, { color }]}>{hint}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, paddingBottom: 8 },
  header: { gap: 14, marginBottom: 8 },
  next: { fontSize: 16, fontWeight: "800" },
  row: { flexDirection: "row", gap: 12 },
  side: {
    flex: 1,
    minHeight: 108,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 8,
  },
  sideText: { fontSize: 22, fontWeight: "800" },
  hint: { fontSize: 13, fontWeight: "700" },
  bottle: {
    minHeight: 108,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  bottleText: { fontSize: 20, fontWeight: "800" },
  link: { minHeight: 48, alignItems: "center", justifyContent: "center" },
});

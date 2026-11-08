import { useRouter } from "expo-router";
import { memo, useCallback, useEffect, useRef } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { createId } from "@/data/id";
import {
  activeFeed,
  breastElapsedMs,
  latestBottleDefaults,
  openBottle,
  sideTotalsMs,
  startBottleFeed,
  startBreastFeed,
  suggestedNextSide,
} from "@/domain/feeds";
import { sincePreviousLabel } from "@/domain/gap";
import type { Logged } from "@/data/repository";
import type { Feed, Side } from "@/domain/types";
import { translate } from "@/i18n";
import { formatMinutes } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { BottleIcon } from "@/ui/icons";
import { tapHaptic } from "@/ui/haptics";
import { useColors } from "@/ui/theme";
import { Muted, NavBar, Screen } from "@/ui/ui";
import { dataStamp, usePagedFeeds } from "@/ui/useHomeLog";
import { useNow } from "@/ui/useNow";

export default function FeedPickScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const baby = app.baby;
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(app.locale, key, vars);
  const nextSide = suggestedNextSide(app.feeds);
  const now = useNow(false);
  const history = usePagedFeeds(baby?.id ?? "", dataStamp(app.feeds));
  const busy = useRef(false);
  const checkedRunning = useRef(false);
  const openRow = useCallback((path: string) => {
    router.push(path);
  }, [router]);
  const renderFeed = useCallback(
    ({ item }: { item: Logged<Feed> }) => (
      <FeedHistoryRow feed={item.item} previousAt={item.previousAt} now={now} locale={app.locale} onOpen={openRow} />
    ),
    [app.locale, now, openRow],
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
      await app.persistFeed(feed);
      router.replace(`/feed/${feed.id}`);
    } finally {
      busy.current = false;
    }
  };

  const start = async (side: Side) => {
    if (busy.current) return;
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
      await app.persistFeed(feed);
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
        keyExtractor={(item) => item.item.id}
        getItemLayout={(_data, index) => ({ length: 72, offset: 72 * index, index })}
        onEndReached={() => {
          if (history.hasMore) history.loadMore();
        }}
        onEndReachedThreshold={0.4}
        contentContainerStyle={styles.body}
        ListHeaderComponent={
          <View style={styles.header}>
        {nextSide ? (
          <Text style={[styles.next, { color: nextSide === "right" ? colors.change : colors.feed }]}>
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
            fill={nextSide === "right" ? colors.change : colors.card}
            color={nextSide === "right" ? colors.changeStrong : colors.ink}
            onPress={() => void start("right")}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("bottle")}
          onPress={() => void startBottle()}
          style={({ pressed }) => [
            styles.bottle,
            { backgroundColor: colors.bottle, borderColor: colors.line, opacity: pressed ? 0.88 : 1 },
          ]}
        >
          <BottleIcon color={colors.onAccent} size={40} />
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

const ROW_HEIGHT = 72;

const FeedHistoryRow = memo(function FeedHistoryRow({
  feed,
  previousAt,
  now,
  locale,
  onOpen,
}: {
  feed: Feed;
  previousAt: string | null;
  now: number;
  locale: "en" | "ko";
  onOpen: (path: string) => void;
}) {
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const detail =
    feed.endedAt == null
      ? t("inProgress")
      : feed.kind === "bottle"
        ? `${feed.bottleContents === "breast_milk" ? t("breastMilk") : t("formula")} ${feed.bottleMl ?? 0} ml`
        : `${sideTotalsMs(feed, now).right > sideTotalsMs(feed, now).left ? t("right") : t("left")} ${formatMinutes(
            breastElapsedMs(feed, now) / 60_000,
            locale,
          )}`;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onOpen(`/feed/${feed.id}`)}
      style={[styles.history, { height: ROW_HEIGHT }]}
    >
      <View style={styles.historyTop}>
        <BottleIcon color={colors.feeding} size={22} />
        <Text style={{ color: colors.muted, flex: 1 }} numberOfLines={1}>
          {detail}
        </Text>
      </View>
      <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 16 }} numberOfLines={1}>
        {sincePreviousLabel(locale, "feed", previousAt, feed.startedAt) ?? ""}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  body: { padding: 20, paddingBottom: 8 },
  header: { gap: 14, marginBottom: 8 },
  next: { fontSize: 16, fontWeight: "800" },
  row: { flexDirection: "row", gap: 12 },
  side: {
    flex: 1,
    minHeight: 108,
    borderRadius: 20,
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
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  bottleText: { fontSize: 20, fontWeight: "800" },
  link: { minHeight: 48, alignItems: "center", justifyContent: "center" },
  history: { justifyContent: "center", gap: 2 },
  historyTop: { flexDirection: "row", alignItems: "center", gap: 10 },
});

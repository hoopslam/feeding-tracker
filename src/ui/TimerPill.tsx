import { Pressable, StyleSheet, Text, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { Square } from "lucide-react-native";

import { activeFeed, endingSide, latestBottleDefaults, openBottle, stopFeed } from "@/domain/feeds";
import { activeSleep } from "@/domain/sleep";
import { formatTimer } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { BottleIcon, SleepIcon } from "@/ui/icons";
import { useColors } from "@/ui/theme";
import { isHomePath, useHomeTab } from "@/ui/timerVisibility";
import { useNow } from "@/ui/useNow";

export function TimerPill() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const tab = useHomeTab();
  const onHome = isHomePath(usePathname());
  const breast = activeFeed(app.feeds);
  const bottle = openBottle(app.feeds);
  const sleep = activeSleep(app.sleeps);
  const feed = breast ?? bottle;
  const running = Boolean(feed || sleep);
  const now = useNow(running);
  const inline =
    onHome && ((tab === "feed" && Boolean(feed)) || (tab === "sleep" && Boolean(sleep) && !feed));
  if (!running || inline) return null;
  const startedAt = feed?.startedAt ?? sleep?.startedAt ?? "";
  const elapsed = formatTimer(Math.max(0, now - Date.parse(startedAt)));
  const side = breast ? endingSide(breast) : null;
  const background = sleep && !feed ? colors.sleep : colors.feed;
  const stop = () => {
    const nowIso = new Date().toISOString();
    if (breast) void app.persistFeed(stopFeed(breast, nowIso));
    else if (bottle) {
      void app.persistFeed({
        ...bottle,
        endedAt: nowIso,
        bottleMl: bottle.bottleMl ?? latestBottleDefaults(app.feeds).ml,
        bottleContents: bottle.bottleContents ?? "formula",
        updatedAt: nowIso,
      });
    } else if (sleep) void app.persistSleep({ ...sleep, endedAt: nowIso, updatedAt: nowIso });
  };
  return (
    <View style={[styles.pill, { backgroundColor: background }]}>
      <Pressable accessibilityRole="button" onPress={() => router.push("/timer")} style={styles.body}>
        {sleep && !feed ? <SleepIcon color={colors.onAccent} size={24} /> : <BottleIcon color={colors.onAccent} size={24} />}
        <Text style={[styles.label, { color: colors.onAccent }]}>
          {side === "left" ? "L" : side === "right" ? "R" : ""}
          {side ? " " : ""}
          {elapsed}
        </Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Stop" hitSlop={8} onPress={stop}>
        <Square color={colors.onAccent} size={18} strokeWidth={2.4} fill={colors.onAccent} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
    paddingLeft: 16,
    paddingRight: 12,
    borderRadius: 24,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  body: { flexDirection: "row", alignItems: "center", gap: 8 },
  label: { fontWeight: "800", fontSize: 21 },
});

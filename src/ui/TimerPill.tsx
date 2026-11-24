import { Pressable, StyleSheet, Text, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Square } from "lucide-react-native";

import { activeFeed, endingSide, latestBottleDefaults, openBottle, stopFeed } from "@/domain/feeds";
import { activeSleep } from "@/domain/sleep";
import { formatTimer } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { BottleIcon, SleepIcon } from "@/ui/icons";
import { useColors, useThemeMode } from "@/ui/theme";
import { useNow } from "@/ui/useNow";

const TAB_BAR = 56;

function onTabScreen(path: string): boolean {
  return path === "/" || path === "/index" || path === "/history" || path === "/growth" || path === "/care" || path === "/settings";
}

export function TimerPill() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const night = useThemeMode() === "night";
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const breast = activeFeed(app.feeds);
  const bottle = openBottle(app.feeds);
  const sleep = activeSleep(app.sleeps);
  const feed = breast ?? bottle;
  const running = Boolean(feed || sleep);
  const now = useNow(running);
  if (!running) return null;
  const startedAt = feed?.startedAt ?? sleep?.startedAt ?? "";
  const elapsed = formatTimer(Math.max(0, now - Date.parse(startedAt)));
  const side = breast ? endingSide(breast) : null;
  const sleepTimer = Boolean(sleep && !feed);
  const hint = sleepTimer ? colors.sleep : colors.feed;
  const background = night ? "rgba(232,223,211,0.88)" : "rgba(43,48,44,0.88)";
  const foreground = night ? "#1A140C" : "#FAF5EC";
  const bottom = insets.bottom + (onTabScreen(path) ? TAB_BAR : 0) + 8;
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
    <View pointerEvents="box-none" style={[styles.overlay, { bottom }]}>
      <View style={[styles.pill, { backgroundColor: background }]}>
        <Pressable accessibilityRole="button" onPress={() => router.push("/timer")} style={styles.body}>
          {sleepTimer ? <SleepIcon color={hint} size={22} /> : <BottleIcon color={hint} size={22} />}
          <Text style={[styles.label, { color: foreground }]}>
            {side === "left" ? "L" : side === "right" ? "R" : ""}
            {side ? " " : ""}
            {elapsed}
          </Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Stop" hitSlop={8} onPress={stop}>
          <Square color={foreground} size={18} strokeWidth={2.4} fill={foreground} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: "absolute", left: 0, right: 0, alignItems: "center", zIndex: 30 },
  pill: {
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
    elevation: 6,
  },
  body: { flexDirection: "row", alignItems: "center", gap: 8 },
  label: { fontWeight: "800", fontSize: 21 },
});

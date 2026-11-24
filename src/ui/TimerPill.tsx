import { Pressable, StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";

import { endingSide } from "@/domain/feeds";
import { formatTimer } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { activeFeed, openBottle } from "@/domain/feeds";
import { activeSleep } from "@/domain/sleep";
import { BottleIcon, SleepIcon } from "@/ui/icons";
import { useColors } from "@/ui/theme";
import { useNow } from "@/ui/useNow";

export function TimerPill() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const breast = activeFeed(app.feeds);
  const bottle = openBottle(app.feeds);
  const sleep = activeSleep(app.sleeps);
  const running = Boolean(breast || bottle || sleep);
  const now = useNow(running);
  if (!running) return null;
  const feed = breast ?? bottle;
  const startedAt = feed?.startedAt ?? sleep?.startedAt ?? "";
  const elapsed = formatTimer(Math.max(0, now - Date.parse(startedAt)));
  const side = breast ? endingSide(breast) : null;
  const background = sleep && !feed ? colors.sleep : colors.feed;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push("/timer")}
      style={[styles.pill, { backgroundColor: background }]}
    >
      {sleep && !feed ? <SleepIcon color={colors.onAccent} size={16} /> : <BottleIcon color={colors.onAccent} size={16} />}
      <Text style={[styles.label, { color: colors.onAccent }]}>{side === "left" ? "L" : side === "right" ? "R" : ""}{side ? " " : ""}{elapsed}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 32,
    marginBottom: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
  },
  label: { fontWeight: "800", fontSize: 14 },
});

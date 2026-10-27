import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { createId } from "@/data/id";
import { activeFeed, startBreastFeed, suggestedNextSide } from "@/domain/feeds";
import type { Side } from "@/domain/types";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { tapHaptic } from "@/ui/haptics";
import { useColors } from "@/ui/theme";
import { NavBar, Screen } from "@/ui/ui";

export default function FeedPickScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const baby = app.baby;
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(app.locale, key, vars);
  const nextSide = suggestedNextSide(app.feeds);
  const busy = useRef(false);
  const checkedRunning = useRef(false);

  useEffect(() => {
    if (checkedRunning.current) return;
    checkedRunning.current = true;
    const running = activeFeed(app.feeds);
    if (running) router.replace(`/feed/${running.id}`);
  }, [app.feeds, router]);

  if (!baby) return null;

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
      <NavBar title={t("homeFeed")} backLabel={t("close")} onBack={() => router.back()} />
      <View style={styles.body}>
        {nextSide ? (
          <Text style={[styles.next, { color: nextSide === "right" ? colors.changeStrong : colors.feedStrong }]}>
            {t("nextSide", { side: t(nextSide) })}
          </Text>
        ) : null}
        <View style={styles.row}>
          <SideButton
            label={t("left")}
            hint={nextSide === "left" ? t("nextSide", { side: t("left") }) : null}
            fill={nextSide === "left" ? colors.feedStrong : colors.feed}
            color={nextSide === "left" ? colors.onAccent : colors.feedStrong}
            onPress={() => void start("left")}
          />
          <SideButton
            label={t("right")}
            hint={nextSide === "right" ? t("nextSide", { side: t("right") }) : null}
            fill={nextSide === "right" ? colors.changeStrong : colors.change}
            color={nextSide === "right" ? colors.onAccent : colors.changeStrong}
            onPress={() => void start("right")}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            tapHaptic();
            router.replace("/bottle");
          }}
          style={({ pressed }) => [
            styles.bottle,
            { backgroundColor: colors.bottleStrong, opacity: pressed ? 0.88 : 1 },
          ]}
        >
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
          <Text style={{ color: colors.primaryStrong, fontWeight: "800", fontSize: 16 }}>{t("addPast")}</Text>
        </Pressable>
      </View>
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
  body: { padding: 20, gap: 14 },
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
  bottle: { minHeight: 64, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  bottleText: { fontSize: 20, fontWeight: "800" },
  link: { minHeight: 48, alignItems: "center", justifyContent: "center" },
});

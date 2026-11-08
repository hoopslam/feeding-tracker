import { useRouter } from "expo-router";
import { useRef } from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { createId } from "@/data/id";
import { activeSleep, startSleep } from "@/domain/sleep";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { tapHaptic } from "@/ui/haptics";
import { SleepIcon } from "@/ui/icons";
import { useColors } from "@/ui/theme";
import { NavBar, Screen } from "@/ui/ui";

export default function SleepPickScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const baby = app.baby;
  const busy = useRef(false);
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  if (!baby) return null;

  const begin = async () => {
    if (busy.current) return;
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
      await app.persistSleep(row);
      router.replace(`/sleep/${row.id}`);
    } finally {
      busy.current = false;
    }
  };

  return (
    <Screen>
      <NavBar title={t("homeSleep")} backLabel={t("back")} onBack={() => router.back()} />
      <Pressable
        accessibilityRole="button"
        onPress={() => void begin()}
        style={[styles.start, { backgroundColor: colors.sleep, borderColor: colors.line }]}
      >
        <SleepIcon color={colors.onAccent} size={40} />
        <Text style={[styles.label, { color: colors.onAccent }]}>{t("startSleep")}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push("/sleep/new")} style={styles.link}>
        <Text style={{ color: colors.ink, fontWeight: "800", fontSize: 16 }}>{t("addPastSleep")}</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  start: {
    margin: 20,
    minHeight: 108,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  label: { fontSize: 22, fontWeight: "800" },
  link: { minHeight: 48, alignItems: "center", justifyContent: "center" },
});

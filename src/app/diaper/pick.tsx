import { useRouter } from "expo-router";
import { useRef } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { createId } from "@/data/id";
import { createDiaper } from "@/domain/diapers";
import type { DiaperKind } from "@/domain/types";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { showDiaperToast } from "@/ui/diaperToast";
import { tapHaptic } from "@/ui/haptics";
import { useColors } from "@/ui/theme";
import { NavBar, Screen } from "@/ui/ui";

export default function DiaperPickScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const baby = app.baby;
  const busy = useRef(false);
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);

  if (!baby) return null;

  const save = async (kind: DiaperKind) => {
    if (busy.current) return;
    busy.current = true;
    tapHaptic();
    try {
      const nowIso = new Date().toISOString();
      const row = createDiaper({
        id: createId(),
        householdId: app.householdId,
        babyId: baby.id,
        kind,
        atIso: nowIso,
        nowIso,
      });
      await app.persistDiaper(row);
      showDiaperToast(row.id);
      router.back();
    } finally {
      busy.current = false;
    }
  };

  return (
    <Screen>
      <NavBar title={t("homeChange")} backLabel={t("close")} onBack={() => router.back()} />
      <View style={styles.body}>
        <KindButton label={t("pee")} background={colors.primaryStrong} color={colors.onAccent} onPress={() => void save("pee")} />
        <KindButton label={t("poop")} background={colors.changeStrong} color={colors.onAccent} onPress={() => void save("poop")} />
        <KindButton label={t("both")} background={colors.bottleStrong} color={colors.onAccent} onPress={() => void save("both")} />
      </View>
    </Screen>
  );
}

function KindButton({
  label,
  background,
  color,
  onPress,
}: {
  label: string;
  background: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.kind, { backgroundColor: background, opacity: pressed ? 0.88 : 1 }]}
    >
      <Text style={[styles.kindText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, gap: 12 },
  kind: { minHeight: 76, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  kindText: { fontSize: 22, fontWeight: "800" },
});
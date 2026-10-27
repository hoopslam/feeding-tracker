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
import { DiaperKindMarks } from "@/ui/icons";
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
        <KindButton kind="pee" label={t("pee")} background={colors.primary} color={colors.onAccent} onPress={() => void save("pee")} />
        <KindButton kind="poop" label={t("poop")} background={colors.change} color={colors.onAccent} onPress={() => void save("poop")} />
        <KindButton kind="both" label={t("both")} background={colors.bottle} color={colors.onAccent} onPress={() => void save("both")} />
      </View>
    </Screen>
  );
}

function KindButton({
  kind,
  label,
  background,
  color,
  onPress,
}: {
  kind: DiaperKind;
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
      <View style={styles.kindRow}>
        <DiaperKindMarks kind={kind} color={color} size={28} />
        <Text style={[styles.kindText, { color }]}>{label}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { padding: 20, gap: 12 },
  kind: { minHeight: 76, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  kindRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  kindText: { fontSize: 22, fontWeight: "800" },
});
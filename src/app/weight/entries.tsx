import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet } from "react-native";

import { formatWeight } from "@/domain/measure";
import { translate } from "@/i18n";
import { formatDay } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { useColors } from "@/ui/theme";
import { Muted, NavBar, Screen, Text } from "@/ui/ui";

export default function WeightEntriesScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const rows = [...app.weights].sort((a, b) => b.measuredOn.localeCompare(a.measuredOn) || b.createdAt.localeCompare(a.createdAt));
  return (
    <Screen>
      <NavBar title={t("weightEntries")} backLabel={t("back")} onBack={() => router.back()} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
        {rows.length === 0 ? <Muted>{t("noEntries")}</Muted> : null}
        {rows.map((weight) => (
          <Pressable
            key={weight.id}
            accessibilityRole="button"
            onPress={() => router.push(`/weight/${weight.id}`)}
            style={[styles.row, { borderColor: colors.line }]}
          >
            <Text style={{ color: colors.ink, fontWeight: "700" }}>{formatDay(weight.measuredOn, app.locale)}</Text>
            <Text style={{ color: colors.muted }}>{formatWeight(weight.weightG, app.weightUnit)}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 24 },
  row: {
    minHeight: 48,
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
});

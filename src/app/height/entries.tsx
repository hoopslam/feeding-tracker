import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";

import { translate } from "@/i18n";
import { formatDay } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { useColors } from "@/ui/theme";
import { Muted, NavBar, Screen } from "@/ui/ui";

export default function HeightEntriesScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const rows = [...app.heights].sort((a, b) => b.measuredOn.localeCompare(a.measuredOn) || b.createdAt.localeCompare(a.createdAt));
  const value = (cm: number) => (app.weightUnit === "lbs" ? `${(cm / 2.54).toFixed(1)} in` : `${cm.toFixed(1)} cm`);
  return (
    <Screen>
      <NavBar title={t("heightEntries")} backLabel={t("back")} onBack={() => router.back()} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
        {rows.length === 0 ? <Muted>{t("noEntries")}</Muted> : null}
        {rows.map((height) => (
          <Pressable
            key={height.id}
            accessibilityRole="button"
            onPress={() => router.push(`/height/${height.id}`)}
            style={[styles.row, { borderColor: colors.line }]}
          >
            <Text style={{ color: colors.ink, fontWeight: "700" }}>{formatDay(height.measuredOn, app.locale)}</Text>
            <Text style={{ color: colors.muted }}>{value(height.heightCm)}</Text>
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

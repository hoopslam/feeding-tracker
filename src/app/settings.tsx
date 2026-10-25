import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { todayDateKey } from "@/domain/dates";
import type { WeightUnit } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { useApp } from "@/state/AppState";
import { AccountPanel } from "@/ui/AccountPanel";
import { shareJsonFile } from "@/ui/shareExport";
import { useColors } from "@/ui/theme";
import { BigButton, Choice, Disclaimer, FieldLabel, Muted, NavBar, Screen, Title } from "@/ui/ui";

export default function SettingsScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const [exportError, setExportError] = useState<string | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const exportLog = async () => {
    setExportError(null);
    try {
      const dump = await app.exportData();
      await shareJsonFile(`feeding-tracker-${todayDateKey()}.json`, JSON.stringify(dump, null, 2));
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "";
      if (/cancel|dismiss/i.test(message)) return;
      setExportError(t("exportFailed"));
    }
  };

  return (
    <Screen>
      <NavBar title={t("settings")} backLabel={t("back")} onBack={() => router.back()} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
        <Title>{app.baby?.name ?? t("appName")}</Title>
        <AccountPanel />
        <View style={styles.block}>
          <FieldLabel>{t("language")}</FieldLabel>
          <Choice
            value={app.locale}
            onChange={(value) => void app.setLocale(value as Locale)}
            options={[
              { value: "en", label: t("english") },
              { value: "ko", label: t("korean") },
            ]}
          />
        </View>
        <View style={styles.block}>
          <FieldLabel>{t("weightUnit")}</FieldLabel>
          <Choice
            value={app.weightUnit}
            onChange={(value) => void app.setWeightUnit(value as WeightUnit)}
            options={[
              { value: "kg", label: t("kilograms") },
              { value: "g", label: t("grams") },
            ]}
          />
        </View>
        {app.baby ? (
          <BigButton
            label={t("editBaby")}
            background={colors.accent}
            color={colors.onAccent}
            onPress={() => router.push("/baby")}
          />
        ) : null}
        <BigButton
          label={t("sourcesTitle")}
          background={colors.card}
          color={colors.ink}
          onPress={() => router.push("/sources")}
        />
        <Muted>{t("aboutDeferred")}</Muted>
        <Muted>{t("deferredBody")}</Muted>
        <Disclaimer text={t("disclaimerFull")} />
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: advancedOpen }}
          onPress={() => setAdvancedOpen((open) => !open)}
        >
          <Text style={{ color: colors.muted, fontSize: 15, fontWeight: "700" }}>{t("advanced")}</Text>
        </Pressable>
        {advancedOpen ? (
          <View style={styles.block}>
            <BigButton
              label={t("exportData")}
              background={colors.card}
              color={colors.ink}
              onPress={() => void exportLog()}
            />
            <Muted>{t("exportHint")}</Muted>
            {exportError ? <Text style={{ color: colors.danger }}>{exportError}</Text> : null}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  block: { gap: 6 },
});

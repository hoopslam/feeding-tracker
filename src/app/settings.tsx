import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, Switch, View } from "react-native";

import type { WeightUnit } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { useApp } from "@/state/AppState";
import { AccountPanel } from "@/ui/AccountPanel";
import { useColors } from "@/ui/theme";
import { BigButton, Choice, Disclaimer, FieldLabel, Muted, NavBar, Screen, Title } from "@/ui/ui";

export default function SettingsScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);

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
          <View style={styles.reminder}>
            <View style={styles.grow}>
              <FieldLabel>{t("careReminders")}</FieldLabel>
              <Muted>{t("careRemindersHint")}</Muted>
            </View>
            <Switch
              accessibilityLabel={t("careReminders")}
              value={app.remindersEnabled}
              onValueChange={(value) => void app.setRemindersEnabled(value)}
              trackColor={{ true: colors.primaryStrong, false: colors.line }}
              thumbColor={colors.card}
            />
          </View>
          {app.remindersDenied ? <Muted>{t("careRemindersDenied")}</Muted> : null}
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
            background={colors.primaryStrong}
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
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  block: { gap: 6 },
  reminder: { flexDirection: "row", alignItems: "center", gap: 12 },
  grow: { flex: 1, gap: 4 },
});

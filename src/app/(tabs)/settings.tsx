import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";

import type { WeightUnit } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { useApp } from "@/state/AppState";
import { AccountPanel } from "@/ui/AccountPanel";
import { ThemeToggle } from "@/ui/ThemeToggle";
import { PencilIcon } from "@/ui/icons";
import { useColors } from "@/ui/theme";
import { BigButton, Choice, Disclaimer, FieldLabel, InfoLine, Muted, Screen, Text, TextField, Title } from "@/ui/ui";
import type { HouseholdChoice } from "@/sync/engine";

export default function SettingsScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(app.locale, key, vars);
  const signedIn = app.account.phase !== "signed-out" && app.account.email;
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [households, setHouseholds] = useState<HouseholdChoice[]>([]);

  useEffect(() => {
    if (!signedIn) {
      setHouseholds([]);
      return;
    }
    void app.listHouseholds().then(setHouseholds).catch(() => setHouseholds([]));
  }, [signedIn, app.householdId, app.listHouseholds]);

  return (
    <Screen padBottom={false}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: colors.ink }]}>{t("settings")}</Text>
        <ThemeToggle />
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
        <View style={styles.babyRow}>
          <Title>{app.baby?.name ?? t("appName")}</Title>
          {app.baby ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t("editBaby")} hitSlop={8} onPress={() => router.push("/baby")}>
              <PencilIcon color={colors.ink} size={22} />
            </Pressable>
          ) : null}
        </View>
        <AccountPanel />
        <View style={styles.block}>
          <FieldLabel>{t("joinTitle")}</FieldLabel>
          {signedIn ? null : <Muted>{t("signInToJoin")}</Muted>}
          <TextField
            label={t("joinCode")}
            value={code}
            onChangeText={(value) => setCode(value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
            autoCapitalize="characters"
            maxLength={6}
            placeholder="ABC234"
          />
          <BigButton
            label={busy ? "…" : t("joinSubmit")}
            background={colors.primary}
            color={colors.onPrimary}
            onPress={() => {
              if (!signedIn) {
                setProblem(t("signInToJoin"));
                return;
              }
              setBusy(true);
              setProblem(null);
              void app
                .acceptCode(code)
                .then(() => {
                  setCode("");
                  return app.listHouseholds().then(setHouseholds);
                })
                .catch(() => setProblem(t("joinFailed")))
                .finally(() => setBusy(false));
            }}
          />
          {households
            .filter((household) => household.id !== app.householdId)
            .map((household) => (
              <BigButton
                key={household.id}
                label={t("useHousehold", { name: household.name })}
                background={colors.card}
                color={colors.ink}
                onPress={() => {
                  setBusy(true);
                  setProblem(null);
                  void app
                    .useHousehold(household.id)
                    .catch(() => setProblem(t("joinFailed")))
                    .finally(() => setBusy(false));
                }}
              />
            ))}
          {problem ? <Text style={{ color: colors.danger }}>{problem}</Text> : null}
        </View>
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
              trackColor={{ true: colors.primary, false: colors.line }}
              thumbColor={colors.onAccent}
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
              { value: "lbs", label: t("grams") },
            ]}
          />
        </View>
        <InfoLine summary={t("aboutDeferred")} detail={t("deferredBody")} />
        <Disclaimer text={t("disclaimerFull")} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { minHeight: 56, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerTitle: { fontSize: 22, fontWeight: "800" },
  babyRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  block: { gap: 6 },
  reminder: { flexDirection: "row", alignItems: "center", gap: 12 },
  grow: { flex: 1, gap: 4 },
});

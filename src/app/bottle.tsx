import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { createId } from "@/data/id";
import { isoToLocalParts, localDateTimeToIso, shiftMinutes, todayDateKey } from "@/domain/dates";
import { buildBottleFeed } from "@/domain/feeds";
import type { BottleContents } from "@/domain/types";
import { translate } from "@/i18n";
import { formatClock } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { useColors } from "@/ui/theme";
import { BigButton, Choice, Disclaimer, FieldLabel, NavBar, Screen, TextField } from "@/ui/ui";

const PRESETS = [60, 90, 120, 150, 180];

export default function BottleScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const baby = app.baby;
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const [ml, setMl] = useState("90");
  const [contents, setContents] = useState<BottleContents>("breast_milk");
  const [atIso, setAtIso] = useState(() => new Date().toISOString());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [savedMl, savedContents] = await Promise.all([
        app.getSetting("lastBottleMl"),
        app.getSetting("lastBottleContents"),
      ]);
      if (cancelled) return;
      if (savedMl && Number(savedMl) > 0) setMl(savedMl);
      if (savedContents === "formula" || savedContents === "breast_milk") setContents(savedContents);
    })();
    return () => {
      cancelled = true;
    };
  }, [app]);

  if (!baby) return null;
  const amount = Number(ml);

  const save = async () => {
    if (!Number.isFinite(amount) || amount < 1 || amount > 500) {
      setError(t("invalidMl"));
      return;
    }
    const parts = isoToLocalParts(atIso);
    if (parts.date > todayDateKey()) {
      setError(t("futureDate"));
      return;
    }
    const nowIso = new Date().toISOString();
    const feed = buildBottleFeed({
      id: createId(),
      householdId: app.householdId,
      babyId: baby.id,
      nowIso,
      atIso: localDateTimeToIso(parts.date, parts.time),
      ml: amount,
      contents,
      note: null,
    });
    await app.persistFeed(feed);
    await app.setSetting("lastBottleMl", String(Math.round(amount)));
    await app.setSetting("lastBottleContents", contents);
    router.back();
  };

  return (
    <Screen>
      <NavBar title={t("bottle")} backLabel={t("close")} onBack={() => router.back()} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={[styles.amount, { color: colors.ink }]}>{Number.isFinite(amount) ? Math.round(amount) : "—"} ml</Text>
        <View style={styles.row}>
          <View style={styles.grow}>
            <BigButton
              label="−10"
              background={colors.card}
              color={colors.ink}
              onPress={() => setMl(String(Math.max(10, Math.round(amount || 0) - 10)))}
            />
          </View>
          <View style={styles.grow}>
            <BigButton
              label="+10"
              background={colors.card}
              color={colors.ink}
              onPress={() => setMl(String(Math.min(500, Math.round(amount || 0) + 10)))}
            />
          </View>
        </View>
        <View style={styles.presets}>
          {PRESETS.map((preset) => (
            <Pressable
              key={preset}
              accessibilityRole="button"
              onPress={() => setMl(String(preset))}
              style={[
                styles.preset,
                { borderColor: colors.line, backgroundColor: Number(ml) === preset ? colors.accent : colors.card },
              ]}
            >
              <Text style={{ color: Number(ml) === preset ? colors.onAccent : colors.ink, fontWeight: "800" }}>
                {preset}
              </Text>
            </Pressable>
          ))}
        </View>
        <FieldLabel>{t("bottleAmount")}</FieldLabel>
        <TextField label={t("bottleAmount")} value={ml} onChangeText={setMl} keyboard="number-pad" />
        <Choice
          value={contents}
          onChange={(value) => setContents(value as BottleContents)}
          options={[
            { value: "breast_milk", label: t("breastMilk") },
            { value: "formula", label: t("formula") },
          ]}
        />
        <Text style={{ color: colors.ink, fontWeight: "700" }}>
          {t("when")} {formatClock(atIso, app.locale)}
        </Text>
        <View style={styles.row}>
          <View style={styles.grow}>
            <BigButton
              label={t("earlier5")}
              background={colors.card}
              color={colors.ink}
              onPress={() => setAtIso(shiftMinutes(atIso, -5))}
            />
          </View>
          <View style={styles.grow}>
            <BigButton label={t("now")} background={colors.card} color={colors.ink} onPress={() => setAtIso(new Date().toISOString())} />
          </View>
        </View>
        {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
        <BigButton label={t("saveBottle")} background={colors.bottle} color={colors.onAccent} onPress={() => void save()} />
        <Disclaimer text={t("disclaimerShort")} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 12, paddingBottom: 32 },
  amount: { fontSize: 56, lineHeight: 64, fontWeight: "800", textAlign: "center" },
  row: { flexDirection: "row", gap: 8 },
  grow: { flex: 1 },
  presets: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  preset: {
    minWidth: 64,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
});

import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { isIsoDate, isIsoTime, todayDateKey } from "@/domain/dates";
import { formatWeight, formatWeightInput, parseWeightToGrams } from "@/domain/measure";
import type { Baby, Sex, WeightUnit } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { DateField } from "@/ui/datePicker";
import { TimeStepper } from "@/ui/fields";
import { useColors } from "@/ui/theme";
import { BigButton, Choice, Disclaimer, FieldLabel, Muted, TextField } from "@/ui/ui";

export type BabyDraft = {
  name: string;
  sex: Sex;
  birthDate: string;
  birthTime: string | null;
  birthWeightG: number;
  currentWeightG: number | null;
  currentWeightOn: string | null;
};

export function BabyForm({
  locale,
  weightUnit,
  initial,
  submitLabel,
  askCurrentWeight = false,
  onSubmit,
}: {
  locale: Locale;
  weightUnit: WeightUnit;
  initial?: Baby | null;
  submitLabel: string;
  askCurrentWeight?: boolean;
  onSubmit: (draft: BabyDraft) => Promise<void>;
}) {
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const [name, setName] = useState(initial?.name ?? "");
  const [sex, setSex] = useState<Sex>(initial?.sex ?? "male");
  const [birthDate, setBirthDate] = useState(initial?.birthDate ?? todayDateKey());
  const [birthTime, setBirthTime] = useState(initial?.birthTime ?? "");
  const [weightText, setWeightText] = useState(
    initial ? formatWeightInput(initial.birthWeightG, weightUnit) : "",
  );
  const [currentText, setCurrentText] = useState("");
  const [currentOn, setCurrentOn] = useState(todayDateKey());
  useEffect(() => {
    if (currentOn < birthDate) setCurrentOn(birthDate);
  }, [birthDate, currentOn]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const grams = parseWeightToGrams(weightText, weightUnit);
  const currentGrams = currentText.trim().length === 0 ? null : parseWeightToGrams(currentText, weightUnit);

  const submit = async () => {
    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 40) {
      setError(t("invalidName"));
      return;
    }
    if (!isIsoDate(birthDate) || birthDate > todayDateKey()) {
      setError(birthDate > todayDateKey() ? t("futureDate") : t("invalidDate"));
      return;
    }
    if (birthTime.length > 0 && !isIsoTime(birthTime)) {
      setError(t("invalidTime"));
      return;
    }
    if (grams == null || grams > 8000) {
      setError(t("invalidWeight"));
      return;
    }
    if (askCurrentWeight && currentText.trim().length > 0) {
      if (currentGrams == null) {
        setError(t("invalidWeight"));
        return;
      }
      if (!isIsoDate(currentOn) || currentOn > todayDateKey() || currentOn < birthDate) {
        setError(currentOn > todayDateKey() ? t("futureDate") : t("invalidDate"));
        return;
      }
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        name: trimmed,
        sex,
        birthDate,
        birthTime: birthTime.length > 0 ? birthTime : null,
        birthWeightG: grams,
        currentWeightG: askCurrentWeight && currentText.trim().length > 0 ? currentGrams : null,
        currentWeightOn: askCurrentWeight && currentText.trim().length > 0 ? currentOn : null,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={[styles.heading, { color: colors.ink }]}>{initial ? t("editBaby") : t("babyProfile")}</Text>
      <Muted>{t("babyIntro")}</Muted>
      <View style={styles.block}>
        <FieldLabel>{t("babyName")}</FieldLabel>
        <TextField label={t("babyName")} value={name} onChangeText={setName} placeholder={t("namePlaceholder")} />
      </View>
      <View style={styles.block}>
        <FieldLabel>{t("sex")}</FieldLabel>
        <Choice
          value={sex}
          onChange={(value) => setSex(value as Sex)}
          options={[
            { value: "male", label: t("boy") },
            { value: "female", label: t("girl") },
          ]}
        />
      </View>
      <DateField
        label={t("birthDate")}
        value={birthDate}
        onChange={setBirthDate}
        locale={locale}
        previousLabel={t("dayBefore")}
        nextLabel={t("dayAfter")}
      />
      <TimeStepper
        label={`${t("birthTime")} (${t("birthTimeHint")})`}
        value={birthTime}
        onChange={setBirthTime}
        earlierLabel={t("earlier5")}
        laterLabel={t("later5")}
      />
      {birthTime.length > 0 ? (
        <Pressable accessibilityRole="button" onPress={() => setBirthTime("")}>
          <Text style={{ color: colors.accent, fontWeight: "700" }}>{t("clearTime")}</Text>
        </Pressable>
      ) : null}
      <View style={styles.block}>
        <FieldLabel>
          {t("birthWeight")} ({weightUnit})
        </FieldLabel>
        <TextField
          label={t("birthWeight")}
          value={weightText}
          onChangeText={setWeightText}
          keyboard="decimal-pad"
          placeholder={weightUnit === "kg" ? "3.30" : "3300"}
        />
        {grams != null ? <Muted>{formatWeight(grams, weightUnit === "kg" ? "g" : "kg")}</Muted> : null}
      </View>
      {askCurrentWeight ? (
        <>
          <View style={styles.block}>
            <FieldLabel>
              {t("currentWeight")} ({weightUnit})
            </FieldLabel>
            <TextField
              label={t("currentWeight")}
              value={currentText}
              onChangeText={setCurrentText}
              keyboard="decimal-pad"
              placeholder={weightUnit === "kg" ? "4.10" : "4100"}
            />
            <Muted>{t("currentWeightHint")}</Muted>
            {currentGrams != null ? (
              <Muted>{formatWeight(currentGrams, weightUnit === "kg" ? "g" : "kg")}</Muted>
            ) : null}
          </View>
          {currentText.trim().length > 0 ? (
            <DateField
              label={t("currentWeightDate")}
              value={currentOn < birthDate ? birthDate : currentOn}
              onChange={setCurrentOn}
              locale={locale}
              minimum={birthDate}
              previousLabel={t("dayBefore")}
              nextLabel={t("dayAfter")}
            />
          ) : null}
        </>
      ) : null}
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      <BigButton
        label={saving ? "…" : submitLabel}
        onPress={() => void submit()}
        background={colors.accent}
        color={colors.onAccent}
      />
      <Disclaimer text={t("disclaimerShort")} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  heading: { fontSize: 28, lineHeight: 34, fontWeight: "800" },
  block: { gap: 6 },
});

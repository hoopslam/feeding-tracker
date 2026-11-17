import { useEffect, useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { isIsoDate, todayDateKey } from "@/domain/dates";
import { formatWeight, formatWeightInput, parseWeightToGrams } from "@/domain/measure";
import type { Baby, Sex, WeightUnit } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { DateField } from "@/ui/datePicker";
import { useColors } from "@/ui/theme";
import { BigButton, Choice, Disclaimer, FieldLabel, Muted, Text, TextField } from "@/ui/ui";

export type BabyDraft = {
  name: string;
  sex: Sex;
  birthDate: string;
  birthWeightG: number;
  currentWeightG: number | null;
  currentWeightOn: string | null;
};

export function BabyForm({
  locale,
  weightUnit,
  initial,
  latestWeightG,
  submitLabel,
  askCurrentWeight = false,
  onSubmit,
  footer,
}: {
  locale: Locale;
  weightUnit: WeightUnit;
  initial?: Baby | null;
  latestWeightG?: number;
  submitLabel: string;
  askCurrentWeight?: boolean;
  onSubmit: (draft: BabyDraft) => Promise<void>;
  footer?: ReactNode;
}) {
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const [name, setName] = useState(initial?.name ?? "");
  const [sex, setSex] = useState<Sex>(initial?.sex ?? "male");
  const [birthDate, setBirthDate] = useState(initial?.birthDate ?? todayDateKey());
  const [weightText, setWeightText] = useState(
    initial ? formatWeightInput(initial.birthWeightG, weightUnit) : "",
  );
  const editing = Boolean(initial);
  const [currentText, setCurrentText] = useState(
    editing ? formatWeightInput(latestWeightG ?? initial?.birthWeightG ?? 0, weightUnit) : "",
  );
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
    if (grams == null || grams > 8000) {
      setError(t("invalidWeight"));
      return;
    }
    if (editing && currentGrams == null) {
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
        birthWeightG: grams,
        currentWeightG: editing ? currentGrams : askCurrentWeight && currentText.trim().length > 0 ? currentGrams : null,
        currentWeightOn: editing ? todayDateKey() : askCurrentWeight && currentText.trim().length > 0 ? currentOn : null,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.flex} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={[styles.heading, { color: colors.ink }]}>{initial ? t("editBaby") : t("babyProfile")}</Text>
      {editing ? null : <Muted>{t("babyIntro")}</Muted>}
      <View style={styles.block}>
        <FieldLabel>{t("babyName")}</FieldLabel>
        <TextField label={t("babyName")} value={name} onChangeText={setName} placeholder={t("namePlaceholder")} />
      </View>
      <View style={styles.block}>
        {editing ? null : <FieldLabel>{t("sex")}</FieldLabel>}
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
      <View style={styles.block}>
        <FieldLabel>
          {t("birthWeight")} ({weightUnit})
        </FieldLabel>
        <TextField
          label={t("birthWeight")}
          value={weightText}
          onChangeText={setWeightText}
          keyboard="decimal-pad"
          placeholder={weightUnit === "lbs" ? "7.3" : "3.30"}
        />
        {editing || grams == null ? null : <Muted>{formatWeight(grams, weightUnit === "lbs" ? "kg" : "lbs")}</Muted>}
      </View>
      {editing ? (
        <View style={styles.block}>
          <FieldLabel>
            {t("currentWeightNow")} ({weightUnit})
          </FieldLabel>
          <TextField
            label={t("currentWeightNow")}
            value={currentText}
            onChangeText={setCurrentText}
            keyboard="decimal-pad"
            placeholder={weightUnit === "lbs" ? "9.0" : "4.10"}
          />
        </View>
      ) : null}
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
              placeholder={weightUnit === "lbs" ? "9.0" : "4.10"}
            />
            <Muted>{t("currentWeightHint")}</Muted>
            {currentGrams != null ? (
              <Muted>{formatWeight(currentGrams, weightUnit === "lbs" ? "kg" : "lbs")}</Muted>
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
        background={colors.primary}
        color={colors.onPrimary}
      />
      <Disclaimer text={t("disclaimerShort")} />
      {footer}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  heading: { fontSize: 28, lineHeight: 34, fontWeight: "800" },
  block: { gap: 6 },
});

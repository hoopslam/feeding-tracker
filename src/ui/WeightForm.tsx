import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { createId } from "@/data/id";
import { todayDateKey } from "@/domain/dates";
import { formatWeight, formatWeightInput, parseWeightToGrams } from "@/domain/measure";
import type { WeightEntry, WeightUnit } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { DateField } from "@/ui/datePicker";
import { TrashIcon } from "@/ui/icons";
import { useColors } from "@/ui/theme";
import { BigButton, confirmAction, Disclaimer, FieldLabel, Text, TextField } from "@/ui/ui";

export function WeightForm({
  locale,
  weightUnit,
  householdId,
  babyId,
  existing,
  onSave,
  onDelete,
}: {
  locale: Locale;
  weightUnit: WeightUnit;
  householdId: string;
  babyId: string;
  existing?: WeightEntry | null;
  onSave: (weight: WeightEntry) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}) {
  const colors = useColors();
  const router = useRouter();
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const [date, setDate] = useState(existing?.measuredOn ?? todayDateKey());
  const [text, setText] = useState(existing ? formatWeightInput(existing.weightG, weightUnit) : "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const grams = parseWeightToGrams(text, weightUnit);

  const save = async () => {
    if (date > todayDateKey()) {
      setError(t("futureDate"));
      return;
    }
    if (grams == null) {
      setError(t("invalidWeight"));
      return;
    }
    const nowIso = new Date().toISOString();
    await onSave({
      id: existing?.id ?? createId(),
      householdId,
      babyId,
      measuredOn: date,
      weightG: grams,
      note: note.trim() || null,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      deletedAt: null,
    });
    router.back();
  };

  const remove = async () => {
    if (!existing || !onDelete) return;
    const ok = await confirmAction(t("deleteWeightTitle"), t("deleteWeightBody"), t("delete"), t("cancel"));
    if (!ok) return;
    await onDelete(existing.id);
    router.back();
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <DateField
        label={t("weightDate")}
        value={date}
        onChange={setDate}
        locale={locale}
        previousLabel={t("dayBefore")}
        nextLabel={t("dayAfter")}
      />
      <View style={styles.block}>
        <FieldLabel>
          {t("weightPlaceholder")} ({weightUnit})
        </FieldLabel>
        <TextField
          label={t("weightPlaceholder")}
          value={text}
          onChangeText={setText}
          keyboard="decimal-pad"
          placeholder={weightUnit === "lbs" ? "11.9" : "5.40"}
        />
        {grams != null ? (
          <Text style={{ color: colors.muted }}>{formatWeight(grams, weightUnit === "lbs" ? "kg" : "lbs")}</Text>
        ) : null}
      </View>
      <View style={styles.block}>
        <FieldLabel>
          {t("note")} ({t("optional")})
        </FieldLabel>
        <TextField label={t("note")} value={note} onChangeText={setNote} />
      </View>
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      <BigButton label={t("save")} onPress={() => void save()} background={colors.primary} color={colors.onPrimary} />
      {existing && onDelete ? (
        <Pressable accessibilityRole="button" onPress={() => void remove()} style={styles.delete}>
          <TrashIcon color={colors.danger} size={18} />
          <Text style={{ color: colors.danger, fontWeight: "700" }}>{t("delete")}</Text>
        </Pressable>
      ) : null}
      <Disclaimer text={t("disclaimerShort")} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  block: { gap: 6 },
  delete: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
});

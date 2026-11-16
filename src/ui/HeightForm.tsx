import { useState } from "react";
import { Pressable, ScrollView, StyleSheet } from "react-native";
import { useRouter } from "expo-router";

import { createId } from "@/data/id";
import { todayDateKey } from "@/domain/dates";
import type { HeightEntry, WeightUnit } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { DateField } from "@/ui/datePicker";
import { TrashIcon } from "@/ui/icons";
import { useColors } from "@/ui/theme";
import { BigButton, confirmAction, Disclaimer, FieldLabel, Text, TextField } from "@/ui/ui";

export function HeightForm({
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
  existing?: HeightEntry | null;
  onSave: (height: HeightEntry) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}) {
  const colors = useColors();
  const router = useRouter();
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const [date, setDate] = useState(existing?.measuredOn ?? todayDateKey());
  const [text, setText] = useState(existing ? formatHeightInput(existing.heightCm, weightUnit) : "");
  const [note, setNote] = useState(existing?.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const cm = parseHeightToCm(text, weightUnit);

  const save = async () => {
    if (date > todayDateKey()) {
      setError(t("futureDate"));
      return;
    }
    if (cm == null) {
      setError(t("invalidHeight"));
      return;
    }
    const nowIso = new Date().toISOString();
    await onSave({
      id: existing?.id ?? createId(),
      householdId,
      babyId,
      measuredOn: date,
      heightCm: cm,
      note: note.trim() || null,
      createdAt: existing?.createdAt ?? nowIso,
      updatedAt: nowIso,
      deletedAt: null,
    });
    router.back();
  };

  const remove = async () => {
    if (!existing || !onDelete) return;
    const ok = await confirmAction(t("deleteHeightTitle"), t("deleteHeightBody"), t("delete"), t("cancel"));
    if (!ok) return;
    await onDelete(existing.id);
    router.back();
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <DateField
        label={t("heightDate")}
        value={date}
        onChange={setDate}
        locale={locale}
        previousLabel={t("dayBefore")}
        nextLabel={t("dayAfter")}
      />
      <FieldLabel>{weightUnit === "lbs" ? t("axisIn") : t("axisCm")}</FieldLabel>
      <TextField label={t("statsHeight")} value={text} onChangeText={setText} keyboard="decimal-pad" />
      <FieldLabel>{t("note")}</FieldLabel>
      <TextField label={t("note")} value={note} onChangeText={setNote} />
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      <BigButton label={t("save")} background={colors.primary} color={colors.onPrimary} onPress={() => void save()} />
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

function parseHeightToCm(text: string, unit: WeightUnit): number | null {
  const normalized = text.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) return null;
  const cm = unit === "lbs" ? value * 2.54 : value;
  if (cm < 20 || cm > 120) return null;
  return Math.round(cm * 10) / 10;
}

function formatHeightInput(cm: number, unit: WeightUnit): string {
  const value = unit === "lbs" ? cm / 2.54 : cm;
  return value.toFixed(1).replace(/\.0$/, "");
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 12 },
  delete: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
});

import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { createId } from "@/data/id";
import { isoToLocalParts, localDateTimeToIso } from "@/domain/dates";
import { withSleepBounds } from "@/domain/sleep";
import type { Sleep } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { DateField } from "@/ui/datePicker";
import { TimeField } from "@/ui/timePicker";
import { BigButton, Disclaimer, Text } from "@/ui/ui";
import { useColors } from "@/ui/theme";

export function SleepEditor({
  locale,
  householdId,
  babyId,
  existing,
  onSave,
}: {
  locale: Locale;
  householdId: string;
  babyId: string;
  existing: Sleep | null;
  onSave: (row: Sleep) => Promise<void>;
}) {
  const colors = useColors();
  const router = useRouter();
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const nowParts = isoToLocalParts(new Date().toISOString());
  const startParts = existing ? isoToLocalParts(existing.startedAt) : nowParts;
  const endParts = existing?.endedAt ? isoToLocalParts(existing.endedAt) : nowParts;
  const [startDate, setStartDate] = useState(startParts.date);
  const [startTime, setStartTime] = useState(startParts.time);
  const [endDate, setEndDate] = useState(endParts.date);
  const [endTime, setEndTime] = useState(endParts.time);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const nowIso = new Date().toISOString();
    let startedAt: string;
    let endedAt: string;
    try {
      startedAt = localDateTimeToIso(startDate, startTime);
      endedAt = localDateTimeToIso(endDate, endTime);
    } catch {
      setError(t("invalidDate"));
      return;
    }
    const base: Sleep = existing ?? {
      id: createId(),
      householdId,
      babyId,
      startedAt,
      endedAt,
      note: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      deletedAt: null,
    };
    const next = withSleepBounds(base, startedAt, endedAt, nowIso);
    if (!next) {
      setError(t("invalidSleep"));
      return;
    }
    await onSave(next);
    router.back();
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.block}>
        <DateField label={t("sleepStart")} value={startDate} onChange={setStartDate} locale={locale} previousLabel={t("dayBefore")} nextLabel={t("dayAfter")} />
        <TimeField label={t("sleepStart")} showLabel={false} value={startTime} onChange={setStartTime} locale={locale} />
      </View>
      <View style={styles.block}>
        <DateField label={t("sleepEnd")} value={endDate} onChange={setEndDate} locale={locale} previousLabel={t("dayBefore")} nextLabel={t("dayAfter")} />
        <TimeField label={t("sleepEnd")} showLabel={false} value={endTime} onChange={setEndTime} locale={locale} />
      </View>
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      <BigButton label={t("save")} background={colors.sleep} color={colors.onAccent} onPress={() => void save()} />
      <Disclaimer text={t("disclaimerShort")} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 48 },
  block: { gap: 8 },
  delete: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
});

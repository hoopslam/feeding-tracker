import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { createId } from "@/data/id";
import { isoToLocalParts, localDateTimeToIso } from "@/domain/dates";
import { withSleepBounds } from "@/domain/sleep";
import type { Sleep } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { DateField } from "@/ui/datePicker";
import { TimeField } from "@/ui/timePicker";
import { Disclaimer, Text } from "@/ui/ui";
import { useColors } from "@/ui/theme";

export function SleepEditor({
  locale,
  householdId,
  babyId,
  existing,
  onSave,
  canResume = false,
  onPrepareResume,
}: {
  locale: Locale;
  householdId: string;
  babyId: string;
  existing: Sleep | null;
  onSave: (row: Sleep) => Promise<void>;
  canResume?: boolean;
  onPrepareResume?: () => Promise<boolean>;
}) {
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const nowParts = isoToLocalParts(new Date().toISOString());
  const startParts = existing ? isoToLocalParts(existing.startedAt) : nowParts;
  const endParts = existing?.endedAt ? isoToLocalParts(existing.endedAt) : nowParts;
  const [startDate, setStartDate] = useState(startParts.date);
  const [startTime, setStartTime] = useState(startParts.time);
  const [endDate, setEndDate] = useState(endParts.date);
  const [endTime, setEndTime] = useState(endParts.time);
  const [ongoing, setOngoing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    const nowIso = new Date().toISOString();
    let startedAt: string;
    let endedAt: string | null;
    try {
      startedAt = localDateTimeToIso(startDate, startTime);
      endedAt = ongoing ? null : localDateTimeToIso(endDate, endTime);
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
  };

  const skipSave = useRef(true);
  useEffect(() => {
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    const handle = setTimeout(() => void save(), 400);
    return () => clearTimeout(handle);
  }, [startDate, startTime, endDate, endTime, ongoing]);

  return (
    <View style={styles.content}>
      <View style={styles.block}>
        <DateField label={t("sleepStart")} value={startDate} onChange={setStartDate} locale={locale} previousLabel={t("dayBefore")} nextLabel={t("dayAfter")} />
        <TimeField label={t("sleepStart")} showLabel={false} value={startTime} onChange={setStartTime} locale={locale} />
      </View>
      <View style={styles.block}>
        {ongoing ? null : (
          <>
            <DateField label={t("sleepEnd")} value={endDate} onChange={setEndDate} locale={locale} previousLabel={t("dayBefore")} nextLabel={t("dayAfter")} />
            <TimeField label={t("sleepEnd")} showLabel={false} value={endTime} onChange={setEndTime} locale={locale} />
          </>
        )}
        {canResume ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: ongoing }}
            onPress={() => {
              void (async () => {
                if (!ongoing && onPrepareResume && !(await onPrepareResume())) return;
                if (ongoing) {
                  const parts = isoToLocalParts(new Date().toISOString());
                  setEndDate(parts.date);
                  setEndTime(parts.time);
                }
                setOngoing(!ongoing);
              })();
            }}
            style={[styles.ongoing, { borderColor: colors.line, backgroundColor: ongoing ? colors.sleep : colors.card }]}
          >
            <Text style={{ color: ongoing ? colors.onAccent : colors.ink, fontWeight: "800" }}>{t("ongoing")}</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      <Disclaimer text={t("disclaimerShort")} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, padding: 16, gap: 8, justifyContent: "center" },
  block: { gap: 8 },
  ongoing: { minHeight: 44, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  delete: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
});

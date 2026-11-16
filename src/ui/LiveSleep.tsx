import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { isoToLocalParts, localDateTimeToIso } from "@/domain/dates";
import { withSleepBounds } from "@/domain/sleep";
import type { Sleep } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { formatTimer } from "@/i18n/format";
import { useColors } from "@/ui/theme";
import { DateField } from "@/ui/datePicker";
import { TimeField } from "@/ui/timePicker";
import { BigButton, Disclaimer, Text } from "@/ui/ui";
import { useNow } from "@/ui/useNow";

export function LiveSleep({
  sleep,
  locale,
  onSave,
}: {
  sleep: Sleep;
  locale: Locale;
  onSave: (row: Sleep) => Promise<void>;
}) {
  const colors = useColors();
  const now = useNow(true);
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const parts = isoToLocalParts(sleep.startedAt);
  const [date, setDate] = useState(parts.date);
  const [time, setTime] = useState(parts.time);
  const [error, setError] = useState<string | null>(null);
  const elapsed = Math.max(0, now - Date.parse(sleep.startedAt));

  const adjust = async () => {
    const nowIso = new Date().toISOString();
    let startedAt: string;
    try {
      startedAt = localDateTimeToIso(date, time);
    } catch {
      setError(t("invalidDate"));
      return;
    }
    const next = withSleepBounds(sleep, startedAt, null, nowIso);
    if (!next) {
      setError(t("invalidSleep"));
      return;
    }
    setError(null);
    await onSave(next);
  };

  const stop = async () => {
    const nowIso = new Date().toISOString();
    const next = withSleepBounds(sleep, sleep.startedAt, nowIso, nowIso);
    if (!next) {
      setError(t("invalidSleep"));
      return;
    }
    await onSave(next);
  };

  return (
    <View style={styles.content}>
      <Text style={[styles.timer, { color: colors.ink }]}>{formatTimer(elapsed)}</Text>
      <DateField label={t("sleepStart")} value={date} onChange={setDate} locale={locale} previousLabel={t("dayBefore")} nextLabel={t("dayAfter")} />
      <TimeField label={t("sleepStart")} value={time} onChange={setTime} locale={locale} />
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      <BigButton label={t("save")} background={colors.card} color={colors.ink} onPress={() => void adjust()} />
      <BigButton label={t("stopSleep")} background={colors.primary} color={colors.onPrimary} onPress={() => void stop()} />
      <Disclaimer text={t("disclaimerShort")} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 12 },
  timer: { fontSize: 48, lineHeight: 56, fontWeight: "800", textAlign: "center" },
});

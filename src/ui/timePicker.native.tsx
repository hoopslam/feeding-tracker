import { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";

import { isIsoTime, localDateTimeToIso } from "@/domain/dates";
import { translate, type Locale } from "@/i18n";
import { formatClock } from "@/i18n/format";
import { useColors } from "@/ui/theme";
import { FieldLabel } from "@/ui/ui";

export function TimeField({
  label,
  value,
  onChange,
  locale,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  locale: Locale;
}) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const safe = isIsoTime(value) ? value : "12:00";

  const onPickerChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === "android") setOpen(false);
    if (event.type === "dismissed" || !date) return;
    const hh = String(date.getHours()).padStart(2, "0");
    const mm = String(date.getMinutes()).padStart(2, "0");
    onChange(`${hh}:${mm}`);
  };

  return (
    <View style={styles.block}>
      <FieldLabel>{label}</FieldLabel>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => setOpen(true)}
        style={[styles.button, { borderColor: colors.line, backgroundColor: colors.card }]}
      >
        <Text style={[styles.value, { color: colors.ink }]}>{formatClock(localDateTimeToIso("2026-06-15", safe), locale)}</Text>
      </Pressable>
      {open ? (
        <DateTimePicker
          value={dateFromTime(safe)}
          mode="time"
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={onPickerChange}
        />
      ) : null}
      {Platform.OS === "ios" && open ? (
        <Pressable accessibilityRole="button" onPress={() => setOpen(false)} style={styles.done}>
          <Text style={{ color: colors.accent, fontWeight: "700" }}>{translate(locale, "close")}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function dateFromTime(hhmm: string): Date {
  const [hour, minute] = hhmm.split(":").map(Number);
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0, 0);
}

const styles = StyleSheet.create({
  block: { gap: 6 },
  button: {
    minHeight: 52,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  value: { fontSize: 18, fontWeight: "700" },
  done: { minHeight: 44, alignItems: "center", justifyContent: "center" },
});

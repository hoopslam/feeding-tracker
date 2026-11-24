import { useState } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";

import { dateKeyFromLocalDate, isIsoDate, localNoonFromDateKey, todayDateKey } from "@/domain/dates";
import { formatDay } from "@/i18n/format";
import type { Locale } from "@/i18n";
import { useColors } from "@/ui/theme";
import { FieldLabel, Text } from "@/ui/ui";

export function DateField({
  label,
  value,
  onChange,
  locale,
  minimum,
  allowFuture = false,
  showLabel = true,
  dense = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  locale: Locale;
  minimum?: string;
  previousLabel: string;
  nextLabel: string;
  allowFuture?: boolean;
  showLabel?: boolean;
  dense?: boolean;
}) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  const max = allowFuture ? "9999-12-31" : todayDateKey();
  const safe = isIsoDate(value) && value <= max ? value : allowFuture && isIsoDate(value) ? value : max;
  const minimumKey = minimum && isIsoDate(minimum) && minimum <= max ? minimum : undefined;

  const commit = (date: Date) => {
    let key = dateKeyFromLocalDate(date);
    if (!allowFuture && key > todayDateKey()) key = todayDateKey();
    if (minimumKey && key < minimumKey) key = minimumKey;
    onChange(key);
  };

  const onPickerChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === "android") setOpen(false);
    if (event.type === "dismissed" || !date) return;
    commit(date);
  };

  const picker = (
    <DateTimePicker
      value={localNoonFromDateKey(minimumKey && safe < minimumKey ? minimumKey : safe)}
      mode="date"
      display={Platform.OS === "ios" ? "inline" : "default"}
      maximumDate={allowFuture ? undefined : endOfToday()}
      minimumDate={minimumKey ? localNoonFromDateKey(minimumKey) : undefined}
      onChange={onPickerChange}
    />
  );

  return (
    <View style={styles.block}>
      {showLabel ? <FieldLabel>{label}</FieldLabel> : null}
      {Platform.OS === "android" ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={() => setOpen(true)}
          style={[styles.button, dense ? styles.dense : null, { borderColor: colors.line, backgroundColor: colors.card }]}
        >
          <Text style={[styles.value, dense ? styles.denseText : null, { color: colors.ink }]}>{formatDay(safe, locale)}</Text>
        </Pressable>
      ) : null}
      {Platform.OS === "ios" || open ? picker : null}
    </View>
  );
}

function endOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
}

const styles = StyleSheet.create({
  block: { gap: 6 },
  button: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  dense: { minHeight: 40, borderRadius: 12, paddingHorizontal: 12 },
  value: { fontSize: 18, fontWeight: "700" },
  denseText: { fontSize: 16 },
});

import { useState, type ReactNode } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";

import { dateKeyFromLocalDate, isoToLocalParts, localDateTimeToIso, localNoonFromDateKey, todayDateKey } from "@/domain/dates";
import { formatClock, formatDay } from "@/i18n/format";
import { useSettings, useT } from "@/state/settings";
import { Button } from "@/ui/controls";
import type { DatePickerProps, TimePickerProps } from "@/ui/pickerTypes";
import { Text } from "@/ui/text";
import { radius, space, useColors } from "@/ui/theme";

/** Android shows a dialog that closes itself. iOS shows a wheel under the field until Done. */

export function DatePicker({ label, value, onChange, min }: DatePickerProps) {
  const { locale } = useSettings();
  const [open, setOpen] = useState(false);
  return (
    <PickerField label={label} shown={formatDay(value, locale)} open={open} onOpen={setOpen}>
      <DateTimePicker
        value={localNoonFromDateKey(value)}
        mode="date"
        display={Platform.OS === "ios" ? "inline" : "default"}
        maximumDate={localNoonFromDateKey(todayDateKey())}
        minimumDate={min ? localNoonFromDateKey(min) : undefined}
        onChange={(event, date) => {
          if (Platform.OS === "android") setOpen(false);
          if (picked(event, date)) onChange(dateKeyFromLocalDate(date));
        }}
      />
    </PickerField>
  );
}

export function TimePicker({ label, value, onChange }: TimePickerProps) {
  const { locale } = useSettings();
  const [open, setOpen] = useState(false);
  const at = value ? localDateTimeToIso(todayDateKey(), value) : null;
  const t = useT();
  return (
    <PickerField label={label} shown={at ? formatClock(at, locale) : t("chooseTime")} open={open} onOpen={setOpen}>
      <DateTimePicker
        value={at ? new Date(at) : new Date()}
        mode="time"
        display={Platform.OS === "ios" ? "spinner" : "default"}
        onChange={(event, date) => {
          if (Platform.OS === "android") setOpen(false);
          if (picked(event, date)) onChange(isoToLocalParts(date.toISOString()).time);
        }}
      />
    </PickerField>
  );
}

function picked(event: DateTimePickerEvent, date: Date | undefined): date is Date {
  return event.type !== "dismissed" && date != null;
}

function PickerField({
  label,
  shown,
  open,
  onOpen,
  children,
}: {
  label: string;
  shown: string;
  open: boolean;
  onOpen: (open: boolean) => void;
  children: ReactNode;
}) {
  const colors = useColors();
  const t = useT();
  return (
    <View style={styles.fill}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: shown }}
        onPress={() => onOpen(!open)}
        style={[styles.button, { borderColor: colors.outline, backgroundColor: colors.surface }]}
      >
        <Text variant="strong" tabular>
          {shown}
        </Text>
      </Pressable>
      {open ? children : null}
      {open && Platform.OS === "ios" ? <Button small label={t("done")} onPress={() => onOpen(false)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  button: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radius.control,
    paddingHorizontal: space.m,
    paddingVertical: space.s,
    justifyContent: "center",
  },
});

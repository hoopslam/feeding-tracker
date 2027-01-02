import { useState } from "react";
import { StyleSheet, TextInput } from "react-native";

import { isIsoDate, isIsoTime, todayDateKey } from "@/domain/dates";
import type { DatePickerProps, TimePickerProps } from "@/ui/pickerTypes";
import { radius, space, type, useColors } from "@/ui/theme";

/** Typed fields for the web build. Phones use the system pickers in pickers.native.tsx. */

export function DatePicker({ label, value, onChange, min }: DatePickerProps) {
  const allowed = (date: string) => isIsoDate(date) && date <= todayDateKey() && (!min || date >= min);
  return <TypedField label={label} value={value} accept={allowed} onChange={onChange} />;
}

export function TimePicker({ label, value, onChange }: TimePickerProps) {
  return <TypedField label={label} value={value} placeholder="HH:MM" accept={isIsoTime} onChange={onChange} />;
}

function TypedField({
  label,
  value,
  placeholder,
  accept,
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  accept: (text: string) => boolean;
  onChange: (value: string) => void;
}) {
  const colors = useColors();
  /** Half-typed text, shown until it becomes a value or the value changes elsewhere. */
  const [typed, setTyped] = useState({ text: value, over: value });
  return (
    <TextInput
      accessibilityLabel={label}
      placeholder={placeholder}
      placeholderTextColor={colors.textMuted}
      value={typed.over === value ? typed.text : value}
      onChangeText={(text) => {
        const valid = accept(text);
        setTyped({ text, over: valid ? text : value });
        if (valid) onChange(text);
      }}
      style={[styles.input, { color: colors.text, borderColor: colors.outline, backgroundColor: colors.surface }]}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    ...type.strong,
    fontVariant: ["tabular-nums"],
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radius.control,
    paddingHorizontal: space.m,
  },
});

import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { addDays, isIsoDate, isIsoTime, shiftMinutes, todayDateKey } from "@/domain/dates";
import { FieldLabel, TextField } from "@/ui/ui";
import { useColors } from "@/ui/theme";

export function DateStepper({
  label,
  value,
  onChange,
  previousLabel,
  nextLabel,
  max = todayDateKey(),
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  previousLabel: string;
  nextLabel: string;
  max?: string;
}) {
  const colors = useColors();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const next = isIsoDate(value) ? addDays(value, 1) : value;
  const canNext = isIsoDate(next) && next <= max;
  return (
    <View style={styles.block}>
      <FieldLabel>{label}</FieldLabel>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={previousLabel}
          onPress={() => isIsoDate(value) && onChange(addDays(value, -1))}
          style={[styles.step, { borderColor: colors.line }]}
        >
          <Text style={[styles.stepText, { color: colors.ink }]}>−1</Text>
        </Pressable>
        <View style={styles.grow}>
          <TextField
            label={label}
            value={text}
            keyboard="numbers-and-punctuation"
            onChangeText={(nextText) => {
              setText(nextText);
              if (isIsoDate(nextText) && nextText <= max) onChange(nextText);
            }}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={nextLabel}
          disabled={!canNext}
          onPress={() => canNext && onChange(next)}
          style={[styles.step, { borderColor: colors.line, opacity: canNext ? 1 : 0.35 }]}
        >
          <Text style={[styles.stepText, { color: colors.ink }]}>+1</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function TimeStepper({
  label,
  value,
  onChange,
  earlierLabel,
  laterLabel,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  earlierLabel: string;
  laterLabel: string;
}) {
  const colors = useColors();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const shift = (minutes: number) => {
    if (!isIsoTime(value)) return;
    const iso = `2026-01-01T${value}:00`;
    const shifted = new Date(shiftMinutes(iso, minutes));
    const hh = String(shifted.getHours()).padStart(2, "0");
    const mm = String(shifted.getMinutes()).padStart(2, "0");
    onChange(`${hh}:${mm}`);
  };
  return (
    <View style={styles.block}>
      <FieldLabel>{label}</FieldLabel>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={earlierLabel}
          onPress={() => shift(-5)}
          style={[styles.step, { borderColor: colors.line }]}
        >
          <Text style={[styles.stepText, { color: colors.ink }]}>−5</Text>
        </Pressable>
        <View style={styles.grow}>
          <TextField
            label={label}
            value={text}
            keyboard="numbers-and-punctuation"
            placeholder="HH:mm"
            onChangeText={(nextText) => {
              setText(nextText);
              if (isIsoTime(nextText)) onChange(nextText);
            }}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={laterLabel}
          onPress={() => shift(5)}
          style={[styles.step, { borderColor: colors.line }]}
        >
          <Text style={[styles.stepText, { color: colors.ink }]}>+5</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 6 },
  row: { flexDirection: "row", gap: 8, alignItems: "center" },
  grow: { flex: 1 },
  step: {
    minWidth: 52,
    minHeight: 52,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  stepText: { fontSize: 16, fontWeight: "800" },
});

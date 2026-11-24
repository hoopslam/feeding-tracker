import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { addDays, isIsoDate, todayDateKey } from "@/domain/dates";
import { FieldLabel, Text, TextField } from "@/ui/ui";
import { useColors } from "@/ui/theme";

export function DateStepper({
  label,
  value,
  onChange,
  previousLabel,
  nextLabel,
  max = todayDateKey(),
  dense = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  previousLabel: string;
  nextLabel: string;
  max?: string;
  dense?: boolean;
}) {
  const colors = useColors();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const next = isIsoDate(value) ? addDays(value, 1) : value;
  const canNext = isIsoDate(next) && next <= max;
  return (
    <View style={styles.block}>
      {label ? <FieldLabel>{label}</FieldLabel> : null}
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={previousLabel}
          onPress={() => isIsoDate(value) && onChange(addDays(value, -1))}
          style={[styles.step, dense ? styles.stepDense : null, { borderColor: colors.line, backgroundColor: colors.card }]}
        >
          <Text style={[styles.stepText, { color: colors.ink }]}>−1</Text>
        </Pressable>
        <View style={styles.grow}>
          <TextField
            label={label}
            value={text}
            dense={dense}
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
          style={[styles.step, dense ? styles.stepDense : null, { borderColor: colors.line, backgroundColor: colors.card, opacity: canNext ? 1 : 0.35 }]}
        >
          <Text style={[styles.stepText, { color: colors.ink }]}>+1</Text>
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
    borderWidth: 1,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  stepDense: { minWidth: 44, minHeight: 40, borderRadius: 12 },
  stepText: { fontSize: 16, fontWeight: "800" },
});

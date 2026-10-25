import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { isIsoTime } from "@/domain/dates";
import type { Locale } from "@/i18n";
import { FieldLabel, TextField } from "@/ui/ui";

/** Web stand-in. Phones open the native time picker in timePicker.native.tsx. */
export function TimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  locale: Locale;
}) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <View style={styles.block}>
      <FieldLabel>{label}</FieldLabel>
      <TextField
        label={label}
        value={text}
        placeholder="HH:mm"
        keyboard="numbers-and-punctuation"
        onChangeText={(next) => {
          setText(next);
          if (isIsoTime(next)) onChange(next);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 6 },
});

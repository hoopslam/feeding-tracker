import { StyleSheet, View } from "react-native";

import { useT } from "@/state/settings";
import { Field } from "@/ui/controls";
import { DatePicker, TimePicker } from "@/ui/pickers";
import { space } from "@/ui/theme";

export type When = { date: string; time: string };

/** A date and a time side by side under one label. */
export function WhenField({ label, value, onChange }: { label: string; value: When; onChange: (value: When) => void }) {
  const t = useT();
  return (
    <Field label={label}>
      <View style={styles.row}>
        <DatePicker label={`${label}, ${t("date")}`} value={value.date} onChange={(date) => onChange({ ...value, date })} />
        <TimePicker label={`${label}, ${t("time")}`} value={value.time} onChange={(time) => onChange({ ...value, time })} />
      </View>
    </Field>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: space.s },
});

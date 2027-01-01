import type { ComponentType } from "react";
import { StyleSheet, View } from "react-native";

import { useT } from "@/state/settings";
import { Field } from "@/ui/controls";
import { ClockIcon, type IconProps } from "@/ui/icons";
import { DatePicker, TimePicker } from "@/ui/pickers";
import { space } from "@/ui/theme";

export type When = { date: string; time: string };

/** A date and a time side by side under one label. */
export function WhenField({
  label,
  value,
  onChange,
  Icon = ClockIcon,
}: {
  label: string;
  value: When;
  onChange: (value: When) => void;
  Icon?: ComponentType<IconProps>;
}) {
  const t = useT();
  return (
    <Field label={label} Icon={Icon}>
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

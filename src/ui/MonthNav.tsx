import { StyleSheet, View } from "react-native";

import { shiftMonth } from "@/domain/chartRange";
import { formatMonth } from "@/i18n/format";
import { useSettings, useT } from "@/state/settings";
import { IconButton } from "@/ui/controls";
import { ChevronLeftIcon, ChevronRightIcon } from "@/ui/icons";
import { Text } from "@/ui/text";
import { useColors } from "@/ui/theme";

/** Month title between two arrows. Months are `YYYY-MM`. */
export function MonthNav({
  month,
  min,
  max,
  onChange,
}: {
  month: string;
  min: string;
  max: string;
  onChange: (month: string) => void;
}) {
  const { locale } = useSettings();
  const colors = useColors();
  const t = useT();
  return (
    <View style={styles.row}>
      <IconButton label={t("previousMonth")} disabled={month <= min} onPress={() => onChange(shiftMonth(month, -1))}>
        <ChevronLeftIcon color={colors.text} />
      </IconButton>
      <Text variant="strong">{formatMonth(month, locale)}</Text>
      <IconButton label={t("nextMonth")} disabled={month >= max} onPress={() => onChange(shiftMonth(month, 1))}>
        <ChevronRightIcon color={colors.text} />
      </IconButton>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
});

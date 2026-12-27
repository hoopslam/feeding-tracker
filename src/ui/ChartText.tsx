import { Text, type TextProps } from "react-native-svg";

import { fontFamily, useColors } from "@/ui/theme";

/** An axis label inside a chart. */
export function ChartText(props: TextProps) {
  return <Text fill={useColors().textMuted} fontFamily={fontFamily.medium} fontSize={11} {...props} />;
}

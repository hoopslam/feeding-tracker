import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { Text } from "@/ui/text";
import { radius, space } from "@/ui/theme";

export function Legend({ items }: { items: readonly { label: string; mark: StyleProp<ViewStyle> }[] }) {
  return (
    <View style={styles.legend}>
      {items.map((item) => (
        <View key={item.label} style={styles.item}>
          <View style={[styles.mark, item.mark]} />
          <Text variant="label" tone="textMuted">
            {item.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: "row", flexWrap: "wrap", columnGap: space.l, rowGap: space.xs },
  item: { flexDirection: "row", alignItems: "center", gap: 6 },
  mark: { width: 12, height: 12, borderRadius: radius.round },
});

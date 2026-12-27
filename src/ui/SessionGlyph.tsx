import { StyleSheet, View } from "react-native";

import type { SessionStart } from "@/domain/session";
import { useT } from "@/state/settings";
import { BottleIcon, DiaperIcon, SleepIcon } from "@/ui/icons";
import { Text } from "@/ui/text";
import { radius, useColors } from "@/ui/theme";

/** The round mark for one kind of entry: L or R, a bottle, a diaper, or zzz, on its category color. */
export function SessionGlyph({
  start,
  size = 32,
  outlined = false,
}: {
  start: SessionStart | "change";
  size?: number;
  outlined?: boolean;
}) {
  const colors = useColors();
  const t = useT();
  const fill = start === "sleep" ? colors.sleep : start === "change" ? colors.change : colors.feed;
  const tone = outlined ? "text" : "onAccent";
  const icon = size * 0.56;
  return (
    <View
      style={[
        styles.circle,
        { width: size, height: size, borderColor: fill, backgroundColor: outlined ? "transparent" : fill },
      ]}
    >
      {start === "left" || start === "right" ? (
        <Text
          variant="strong"
          tone={tone}
          allowFontScaling={false}
          style={{ fontSize: size * 0.45, lineHeight: size * 0.6 }}
        >
          {t(start === "left" ? "leftShort" : "rightShort")}
        </Text>
      ) : start === "bottle" ? (
        <BottleIcon color={colors[tone]} size={icon} />
      ) : start === "sleep" ? (
        <SleepIcon color={colors[tone]} size={icon} />
      ) : (
        <DiaperIcon color={colors[tone]} size={icon} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { borderRadius: radius.round, borderWidth: 2, alignItems: "center", justifyContent: "center" },
});

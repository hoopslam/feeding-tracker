import { StyleSheet, View } from "react-native";

import type { SessionStart } from "@/domain/session";
import { useT } from "@/state/settings";
import { BottleIcon, DiaperIcon, SleepIcon, TummyIcon } from "@/ui/icons";
import { Puffy } from "@/ui/Puffy";
import { Text } from "@/ui/text";
import { radius, TOUCH, useColors } from "@/ui/theme";

/** The round mark for one kind of entry: L or R, a bottle, a diaper, zzz, or a baby on its tummy, on its category color. Puffy when it is large enough to be a button. */
export function SessionGlyph({ start, size = 32 }: { start: SessionStart | "change"; size?: number }) {
  const colors = useColors();
  const t = useT();
  const kind = start === "sleep" || start === "tummy" || start === "change" ? start : "feed";
  const icon = size * 0.56;
  const mark = (
    <>
      {start === "left" || start === "right" ? (
        <Text
          variant="heading"
          tone="onAccent"
          allowFontScaling={false}
          style={{ fontSize: size * 0.45, lineHeight: size * 0.6 }}
        >
          {t(start === "left" ? "leftShort" : "rightShort")}
        </Text>
      ) : start === "bottle" ? (
        <BottleIcon color={colors.onAccent} size={icon} />
      ) : start === "sleep" ? (
        <SleepIcon color={colors.onAccent} size={icon} />
      ) : start === "tummy" ? (
        <TummyIcon color={colors.onAccent} size={icon} />
      ) : (
        <DiaperIcon color={colors.onAccent} size={icon} />
      )}
    </>
  );
  if (size >= TOUCH) {
    return (
      <Puffy size={size} fill={colors[kind]} lip={colors[`${kind}Lip`]}>
        {mark}
      </Puffy>
    );
  }
  return <View style={[styles.circle, { width: size, height: size, backgroundColor: colors[kind] }]}>{mark}</View>;
}

const styles = StyleSheet.create({
  circle: { borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
});

import { Pressable, StyleSheet, View } from "react-native";

import { POOP_COLORS, stoolColorAsksPediatrician } from "@/domain/diapers";
import type { PoopColor } from "@/domain/types";
import type { MessageKey } from "@/i18n";
import { useT } from "@/state/settings";
import { Field } from "@/ui/controls";
import { ColorIcon } from "@/ui/icons";
import { Text } from "@/ui/text";
import { radius, space, TOUCH, useColors, type Colors } from "@/ui/theme";

const SWATCH: Record<PoopColor, { label: MessageKey; color: keyof Colors }> = {
  yellow: { label: "colorYellow", color: "stoolYellow" },
  green: { label: "colorGreen", color: "stoolGreen" },
  brown: { label: "colorBrown", color: "stoolBrown" },
  black: { label: "colorBlack", color: "stoolBlack" },
  red: { label: "colorRed", color: "stoolRed" },
  white: { label: "colorWhite", color: "stoolWhite" },
};

export function StoolColorField({
  value,
  onChange,
}: {
  value: PoopColor | null;
  onChange: (value: PoopColor | null) => void;
}) {
  const colors = useColors();
  const t = useT();
  return (
    <Field Icon={ColorIcon} label={t("stoolColor")} hint={stoolColorAsksPediatrician(value) ? t("stoolHint") : null}>
      <View accessibilityRole="radiogroup" accessibilityLabel={t("stoolColor")} style={styles.chips}>
        {[null, ...POOP_COLORS].map((color) => {
          const selected = value === color;
          const swatch = color ? SWATCH[color] : null;
          const label = t(swatch?.label ?? "colorNone");
          return (
            <Pressable
              key={label}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ selected, checked: selected }}
              onPress={() => onChange(color)}
              style={[
                styles.chip,
                { backgroundColor: selected ? colors.change : colors.control },
              ]}
            >
              {swatch ? (
                <View style={[styles.dot, { backgroundColor: colors[swatch.color], borderColor: colors.outline }]} />
              ) : null}
              <Text variant="label" tone={selected ? "onAccent" : "text"}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Field>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.s },
  chip: {
    minHeight: TOUCH,
    borderRadius: radius.round,
    paddingHorizontal: space.m,
    flexDirection: "row",
    alignItems: "center",
    gap: space.s,
  },
  dot: { width: 14, height: 14, borderRadius: radius.round, borderWidth: 1 },
});

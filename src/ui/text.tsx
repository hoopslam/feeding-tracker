import { Text as NativeText, type TextProps } from "react-native";

import { digits, DISPLAY, type, useColors, type Colors, type TypeVariant } from "@/ui/theme";

export type Tone = Extract<
  keyof Colors,
  "text" | "textMuted" | "feedMuted" | "changeMuted" | "sleepMuted" | "tummyMuted" | "onAccent" | "onPill" | "danger" | "feedText" | "changeText" | "sleepText" | "tummyText"
>;

/** The large numerals stop growing before they push the controls beside them off screen. */
const MAX_SCALE: Partial<Record<TypeVariant, number>> = { hero: 1.4, title: 1.6 };

export function Text({
  variant = "body",
  tone = "text",
  tabular = false,
  style,
  ...props
}: TextProps & {
  variant?: TypeVariant;
  tone?: Tone;
  /** Equal-width digits, for times and amounts that change in place. */
  tabular?: boolean;
}) {
  const colors = useColors();
  return (
    <NativeText
      maxFontSizeMultiplier={MAX_SCALE[variant]}
      {...props}
      style={[type[variant], { color: colors[tone] }, tabular ? (DISPLAY.includes(variant) ? digits : { fontVariant: ["tabular-nums"] }) : null, style]}
    />
  );
}

export function Muted({ style, ...props }: TextProps) {
  return <Text variant="small" tone="textMuted" {...props} style={style} />;
}

import { useState, type ComponentType, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View, type TextInputProps } from "react-native";

import { InfoIcon, type IconProps } from "@/ui/icons";
import { Muted, Text } from "@/ui/text";
import { LIP, radius, space, TOUCH, type, useColors } from "@/ui/theme";

/** Space between the track of a choice and the chosen option. */
const CHOICE_INSET = 4;

type ButtonKind = "primary" | "feed" | "change" | "sleep" | "tummy" | "secondary" | "danger";

/**
 * One solid button for the main action of a screen, and a soft fill for the rest. Buttons are
 * round, with a darker edge under them and no outline, so they do not look like a field to type in.
 */
export function Button({
  label,
  hint,
  onPress,
  kind = "secondary",
  icon,
  busy = false,
  disabled = false,
  small = false,
}: {
  label: string;
  /** What it acts on, for screen readers, when the label alone does not say. */
  hint?: string;
  onPress: () => void;
  kind?: ButtonKind;
  icon?: (color: string) => ReactNode;
  /** Shows progress in place of the label and ignores taps. */
  busy?: boolean;
  disabled?: boolean;
  small?: boolean;
}) {
  const colors = useColors();
  const filled = kind !== "secondary" && kind !== "danger";
  const [fill, lip] =
    kind === "primary"
      ? [colors.feed, colors.feedLip]
      : filled
        ? [colors[kind], colors[`${kind}Lip`]]
        : kind === "danger"
          ? [colors.dangerSoft, colors.dangerLip]
          : [colors.control, colors.controlLip];
  const tone = filled ? "onAccent" : kind === "danger" ? "danger" : "text";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: disabled || busy, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      // Pressing it squashes the edge under it.
      style={({ pressed }) => [
        styles.lip,
        { backgroundColor: lip, opacity: disabled ? 0.5 : 1 },
        pressed ? styles.pressed : null,
      ]}
    >
      <View style={[styles.button, small ? styles.small : null, { backgroundColor: fill }]}>
        {busy ? (
          <ActivityIndicator color={colors[tone]} />
        ) : (
          <>
            {icon?.(colors[tone])}
            <Text variant="strong" tone={tone} style={styles.center}>
              {label}
            </Text>
          </>
        )}
      </View>
    </Pressable>
  );
}

export function IconButton({
  label,
  onPress,
  children,
  filled = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
  /** A soft round fill, for one that stands on its own. */
  filled?: boolean;
  disabled?: boolean;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.icon,
        filled ? { backgroundColor: colors.control } : null,
        { opacity: disabled ? 0.3 : pressed ? 0.6 : 1 },
      ]}
    >
      {children}
    </Pressable>
  );
}

export function Choice<T extends string>({
  label,
  options,
  value,
  onChange,
  color = "feed",
}: {
  /** What is being chosen, for screen readers. */
  label: string;
  options: readonly { value: T; label: string; icon?: (color: string) => ReactNode }[];
  /** Null while nothing has been chosen. */
  value: T | null;
  onChange: (value: T) => void;
  /** Fill of the chosen option. */
  color?: "feed" | "change" | "sleep" | "tummy";
}) {
  const colors = useColors();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.choice, { backgroundColor: colors.control }]}
    >
      {options.map((option) => {
        const selected = option.value === value;
        const tone = selected ? "onAccent" : "text";
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ selected, checked: selected }}
            onPress={() => onChange(option.value)}
            style={[styles.choiceItem, { backgroundColor: selected ? colors[color] : "transparent" }]}
          >
            {option.icon?.(colors[tone])}
            <Text variant="strong" tone={tone} style={[styles.center, styles.choiceText]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A visible label over one control. */
export function Field({
  label,
  hint,
  Icon,
  children,
}: {
  label: string;
  hint?: string | null;
  Icon?: ComponentType<IconProps>;
  children: ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={styles.field}>
      <View style={styles.fieldLabel}>
        {Icon ? <Icon color={colors.textMuted} size={16} /> : null}
        <Text variant="label" tone="textMuted">
          {label}
        </Text>
      </View>
      {children}
      {hint ? <Muted>{hint}</Muted> : null}
    </View>
  );
}

export function TextField({
  label,
  hint,
  Icon,
  ...props
}: Pick<
  TextInputProps,
  "value" | "onChangeText" | "placeholder" | "keyboardType" | "autoCapitalize" | "maxLength" | "autoComplete"
> & { label: string; hint?: string | null; Icon?: ComponentType<IconProps> }) {
  const colors = useColors();
  return (
    <Field label={label} hint={hint} Icon={Icon}>
      <TextInput
        accessibilityLabel={label}
        autoCorrect={false}
        placeholderTextColor={colors.textMuted}
        {...props}
        style={[styles.input, { color: colors.text, borderColor: colors.outline, backgroundColor: colors.surface }]}
      />
    </Field>
  );
}

/** A problem with what was entered or saved. Read out as soon as it appears. */
export function Problem({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <Text variant="strong" tone="danger" accessibilityRole="alert" accessibilityLiveRegion="polite">
      {text}
    </Text>
  );
}

export function InfoLine({ summary, detail }: { summary: string; detail: string }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={summary}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={styles.info}
      >
        <InfoIcon color={colors.textMuted} size={18} />
        <Muted style={styles.fill}>{summary}</Muted>
      </Pressable>
      {open ? <Muted>{detail}</Muted> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  lip: { borderRadius: radius.round, paddingBottom: LIP },
  pressed: { paddingBottom: 0, marginTop: LIP },
  button: {
    minHeight: 52,
    borderRadius: radius.round,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.s,
    paddingHorizontal: space.l,
    paddingVertical: space.s,
  },
  small: { minHeight: TOUCH, paddingHorizontal: space.m },
  icon: {
    minWidth: TOUCH,
    minHeight: TOUCH,
    borderRadius: radius.round,
    alignItems: "center",
    justifyContent: "center",
  },
  center: { textAlign: "center", flexShrink: 1 },
  fill: { flex: 1 },
  choice: { flexDirection: "row", borderRadius: radius.card + CHOICE_INSET, padding: CHOICE_INSET },
  choiceItem: {
    flex: 1,
    minHeight: TOUCH,
    borderRadius: radius.card,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingHorizontal: space.xs,
    paddingVertical: space.s,
  },
  choiceText: { fontSize: 15, lineHeight: 20 },
  field: { gap: 6 },
  fieldLabel: { flexDirection: "row", alignItems: "center", gap: 6 },
  input: {
    ...type.body,
    lineHeight: undefined,
    minHeight: 48,
    borderWidth: 2,
    borderRadius: radius.control,
    paddingHorizontal: space.m,
    paddingVertical: space.s,
  },
  info: { minHeight: TOUCH, flexDirection: "row", alignItems: "center", gap: space.s },
});

import { useState, type ReactNode } from "react";
import {
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  View,
  type StyleProp,
  type TextProps,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ChevronLeftIcon } from "@/ui/icons";
import { SyncBanner } from "@/ui/SyncBanner";
import { TimerPill } from "@/ui/TimerPill";
import { fontFamily, fontForWeight, SurfaceProvider, useColors, useThemeMode, type Colors } from "@/ui/theme";

export function Text({ style, ...props }: TextProps) {
  const flat = StyleSheet.flatten(style) ?? {};
  return <RNText {...props} style={[style, { fontFamily: fontForWeight(flat.fontWeight) }]} />;
}

export function Screen({
  children,
  footer,
  padBottom = true,
}: {
  children: ReactNode;
  footer?: ReactNode;
  /** Tab screens already sit above the tab bar, so they skip the extra bottom inset. */
  padBottom?: boolean;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <View style={[styles.column, { paddingTop: insets.top }]}>
        <SyncBanner />
        <View style={styles.flex}>{children}</View>
        {footer ? (
          <View
            style={[
              styles.footer,
              {
                paddingBottom: padBottom ? Math.max(insets.bottom, 12) : 12,
                borderTopColor: colors.line,
                backgroundColor: colors.bg,
              },
            ]}
          >
            {footer}
          </View>
        ) : (
          <View style={{ height: padBottom ? insets.bottom : 0 }} />
        )}
      </View>
      <View pointerEvents="box-none" style={[styles.timerOverlay, { top: insets.top + 6 }]}>
        <TimerPill />
      </View>
    </View>
  );
}

export function NavBar({
  title,
  onBack,
  backLabel,
  trailing,
}: {
  title: string;
  onBack: () => void;
  backLabel: string;
  trailing?: ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={styles.nav}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={backLabel}
        onPress={onBack}
        style={styles.back}
      >
        <ChevronLeftIcon color={colors.link} size={22} />
        <Text style={[styles.backText, { color: colors.link }]}>{backLabel}</Text>
      </Pressable>
      <Text style={[styles.navTitle, { color: colors.ink }]} numberOfLines={1}>
        {title}
      </Text>
      <View style={[styles.back, { alignItems: "flex-end" }]}>{trailing}</View>
    </View>
  );
}

export function Card({
  children,
  style,
  tone = "primary",
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Cream at night and mint by day. Home cards stay primary. */
  tone?: "primary" | "alt";
}) {
  const colors = useColors();
  const day = useThemeMode() === "day";
  return (
    <SurfaceProvider tone={tone}>
      <View
        style={[
          styles.card,
          {
            backgroundColor: tone === "alt" ? colors.cardAlt : colors.card,
            borderColor: tone === "alt" ? colors.lineAlt : colors.line,
            shadowColor: colors.ink,
            shadowOpacity: day ? 0.08 : 0,
            shadowRadius: day ? 12 : 0,
            shadowOffset: { width: 0, height: 4 },
            elevation: day ? 2 : 0,
          },
          style,
        ]}
      >
        {children}
      </View>
    </SurfaceProvider>
  );
}

export function Title({ children }: { children: ReactNode }) {
  const colors = useColors();
  return <Text style={[styles.title, { color: colors.ink }]}>{children}</Text>;
}

export function Muted({ children }: { children: ReactNode }) {
  const colors = useColors();
  return <Text style={[styles.muted, { color: colors.muted }]}>{children}</Text>;
}

export function FieldLabel({ children }: { children: ReactNode }) {
  const colors = useColors();
  return <Text style={[styles.label, { color: colors.muted }]}>{children}</Text>;
}

export function BigButton({
  label,
  onPress,
  background,
  color,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  background: string;
  color: string;
  accessibilityLabel?: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.big,
        { backgroundColor: background, borderColor: colors.line, opacity: pressed ? 0.86 : 1 },
      ]}
    >
      <Text style={[styles.bigText, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function Choice({
  options,
  value,
  onChange,
  dense = false,
}: {
  options: { value: string; label: string; icon?: (color: string) => ReactNode }[];
  value: string;
  onChange: (value: string) => void;
  dense?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={[styles.choice, { borderColor: colors.line }]}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            style={[
              styles.choiceItem,
              dense ? styles.choiceDense : null,
              {
                backgroundColor: selected ? colors.primary : "transparent",
                flexDirection: option.icon ? "column" : "row",
                gap: 2,
                paddingHorizontal: 4,
              },
            ]}
          >
            {option.icon ? option.icon(selected ? colors.onAccent : colors.ink) : null}
            <Text
              style={{
                color: selected ? colors.onAccent : colors.ink,
                fontWeight: "700",
                fontSize: dense ? 15 : option.icon ? 13 : 16,
                textAlign: "center",
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function TextField({
  value,
  onChangeText,
  placeholder,
  keyboard,
  autoCapitalize,
  maxLength,
  label,
  dense = false,
}: {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboard?: "default" | "decimal-pad" | "number-pad" | "numbers-and-punctuation" | "email-address";
  autoCapitalize?: "none" | "characters";
  maxLength?: number;
  label: string;
  dense?: boolean;
}) {
  const colors = useColors();
  return (
    <RNTextInput
      accessibilityLabel={label}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      keyboardType={keyboard ?? "default"}
      autoCapitalize={autoCapitalize}
      maxLength={maxLength}
      autoCorrect={false}
      style={[
        styles.input,
        dense ? styles.inputDense : null,
        { color: colors.ink, borderColor: colors.line, backgroundColor: colors.card },
      ]}
    />
  );
}

export function InfoLine({ summary, detail }: { summary: string; detail: string }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={{ color: colors.ink, flex: 1, fontSize: 15, lineHeight: 20 }}>{summary}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={summary}
          onPress={() => setOpen((value) => !value)}
          style={{
            width: 28,
            height: 28,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: colors.line,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: colors.ink, fontWeight: "800" }}>i</Text>
        </Pressable>
      </View>
      {open ? <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 20 }}>{detail}</Text> : null}
    </View>
  );
}

export function AxisCaption({ y, x }: { y: string; x: string }) {
  const colors = useColors();
  return (
    <Text style={{ color: colors.ink, fontSize: 13, fontWeight: "700" }}>
      {y} · {x}
    </Text>
  );
}

export function Disclaimer({ text }: { text: string }) {
  const colors = useColors();
  return <Text style={[styles.disclaimer, { color: colors.muted }]}>{text}</Text>;
}

export function confirmAction(
  title: string,
  message: string,
  confirmLabel: string,
  cancelLabel: string,
): Promise<boolean> {
  if (Platform.OS === "web") {
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: cancelLabel, style: "cancel", onPress: () => resolve(false) },
      { text: confirmLabel, style: "destructive", onPress: () => resolve(true) },
    ]);
  });
}

export function useThemeColors(): Colors {
  return useColors();
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center" },
  column: { flex: 1, width: "100%", maxWidth: 480 },
  timerOverlay: { position: "absolute", left: 88, right: 88, alignItems: "center", zIndex: 20 },
  flex: { flex: 1 },
  footer: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 12, gap: 8 },
  nav: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, minHeight: 48 },
  back: { minWidth: 72, minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", paddingHorizontal: 8, gap: 2 },
  backText: { fontSize: 16, fontWeight: "700", fontFamily: fontFamily.bold },
  navTitle: { flex: 1, textAlign: "center", fontSize: 17, fontWeight: "700", fontFamily: fontFamily.bold },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 6 },
  title: { fontSize: 28, lineHeight: 34, fontWeight: "700", fontFamily: fontFamily.bold },
  muted: { fontSize: 15, lineHeight: 22, fontFamily: fontFamily.regular },
  label: { fontSize: 13, fontWeight: "700", fontFamily: fontFamily.bold, letterSpacing: 0.2 },
  big: { minHeight: 64, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
  bigText: { fontSize: 20, fontWeight: "800", fontFamily: fontFamily.bold },
  choice: { flexDirection: "row", borderWidth: 1, borderRadius: 12, overflow: "hidden" },
  choiceItem: { flex: 1, minHeight: 64, alignItems: "center", justifyContent: "center", paddingVertical: 6 },
  choiceDense: { minHeight: 40, paddingVertical: 2 },
  input: { minHeight: 52, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, fontSize: 18, fontFamily: fontFamily.regular },
  inputDense: { minHeight: 40, fontSize: 16, paddingHorizontal: 12 },
  disclaimer: { fontSize: 13, lineHeight: 19, fontFamily: fontFamily.regular },
});

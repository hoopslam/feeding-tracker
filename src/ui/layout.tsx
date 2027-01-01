import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useT } from "@/state/settings";
import { ChevronLeftIcon } from "@/ui/icons";
import { Scenery } from "@/ui/Scenery";
import { Text } from "@/ui/text";
import { radius, space, TOUCH, useColors, useThemeChoice } from "@/ui/theme";
import { useGoBack } from "@/ui/useGoBack";

/** Room under a scrolling screen for the floating timer pill. */
export const PILL_SPACE = 80;

/** Screens stay phone-shaped on a tablet or the web. */
export const MAX_WIDTH = 480;

export function Screen({ children, inTabs = false }: { children: ReactNode; inTabs?: boolean }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      <Scenery hills={inTabs} />
      {/* The tab bar already clears the bottom inset. */}
      <View style={[styles.column, { paddingTop: insets.top, paddingBottom: inTabs ? 0 : insets.bottom }]}>
        {children}
      </View>
    </View>
  );
}

/** Scrolling body with the standard margins. */
export function Body({ children }: { children: ReactNode }) {
  return (
    <ScrollView style={styles.fill} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function NavBar({ title, icon, onBack }: { title: string; icon?: ReactNode; onBack?: () => void }) {
  const colors = useColors();
  const t = useT();
  const goBack = useGoBack();
  return (
    <View style={styles.nav}>
      <Pressable accessibilityRole="button" accessibilityLabel={t("back")} onPress={onBack ?? goBack} style={styles.navSide}>
        <ChevronLeftIcon color={colors.text} />
      </Pressable>
      <View style={styles.navTitle}>
        {icon}
        <Text variant="heading" accessibilityRole="header" numberOfLines={1}>
          {title}
        </Text>
      </View>
      <View style={styles.navSide} />
    </View>
  );
}

/** Title row of a tab. */
export function TabHeader({ title, detail, trailing }: { title: string; detail?: string; trailing?: ReactNode }) {
  return (
    <View style={styles.tabHeader}>
      <View style={styles.fill}>
        <Text variant="title" accessibilityRole="header" numberOfLines={1}>
          {title}
        </Text>
        {detail ? (
          <Text variant="small" tone="textMuted">
            {detail}
          </Text>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const colors = useColors();
  const day = useThemeChoice() === "day";
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
        day ? [styles.raised, { shadowColor: colors.text }] : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** A titled group of controls. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="heading" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center" },
  column: { flex: 1, width: "100%", maxWidth: MAX_WIDTH },
  fill: { flex: 1 },
  body: { padding: space.xl, gap: space.l, paddingBottom: PILL_SPACE },
  nav: { flexDirection: "row", alignItems: "center", paddingHorizontal: space.s, minHeight: 48 },
  navSide: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
  navTitle: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.s },
  tabHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.m,
    paddingHorizontal: space.xl,
    paddingTop: space.m,
    paddingBottom: space.s,
  },
  card: { borderWidth: 2, borderRadius: radius.card, padding: space.l, gap: space.m },
  raised: { shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  section: { gap: space.s },
});

import { useEffect } from "react";
import { AccessibilityInfo, Platform, StyleSheet, View } from "react-native";

import { useToast } from "@/state/actions";
import { useT } from "@/state/settings";
import { Button, IconButton } from "@/ui/controls";
import { CloseIcon } from "@/ui/icons";
import { Text } from "@/ui/text";
import { radius, space, useColors } from "@/ui/theme";

/** Says that something was not saved. It stays until it is tried again or closed. */
export function ToastHost() {
  const { toast, dismiss } = useToast();
  const colors = useColors();
  const t = useT();

  useEffect(() => {
    // Android and web announce the live region below.
    if (toast && Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(toast.text);
  }, [toast]);

  if (!toast) return null;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.bar, { backgroundColor: colors.surface, borderColor: colors.danger }]}
    >
      <Text variant="strong" tone="danger" style={styles.text}>
        {toast.text}
      </Text>
      <Button small label={t("tryAgain")} onPress={toast.retry} />
      <IconButton label={t("close")} onPress={dismiss}>
        <CloseIcon color={colors.textMuted} size={20} />
      </IconButton>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    marginHorizontal: space.m,
    marginBottom: space.s,
    borderWidth: 1,
    borderRadius: radius.card,
    paddingLeft: space.l,
    paddingVertical: space.s,
  },
  text: { flex: 1 },
});

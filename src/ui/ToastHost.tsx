import { useEffect } from "react";
import { AccessibilityInfo, Platform, StyleSheet, View } from "react-native";

import { useToast } from "@/state/actions";
import { useT } from "@/state/settings";
import { Button, IconButton } from "@/ui/controls";
import { CloseIcon } from "@/ui/icons";
import { Text } from "@/ui/text";
import { radius, space, useColors } from "@/ui/theme";

const VISIBLE_MS = 10_000;

/** Android lets people ask for longer on-screen messages. Elsewhere the default stands. */
async function visibleMs(): Promise<number> {
  if (Platform.OS !== "android") return VISIBLE_MS;
  return AccessibilityInfo.getRecommendedTimeoutMillis(VISIBLE_MS).catch(() => VISIBLE_MS);
}

/** The message bar with Undo. A failed save stays until it is tried again or closed. */
export function ToastHost() {
  const { toast, dismiss } = useToast();
  const colors = useColors();
  const t = useT();

  useEffect(() => {
    if (!toast) return;
    // Android and web announce the live region below.
    if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(toast.text);
    if (toast.failed) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let gone = false;
    void visibleMs().then((ms) => {
      if (!gone) timer = setTimeout(dismiss, ms);
    });
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [toast, dismiss]);

  if (!toast) return null;
  const action = toast.action ? <Button small label={toast.action.label} onPress={toast.action.run} /> : null;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.bar, { backgroundColor: colors.surface, borderColor: toast.failed ? colors.danger : colors.outline }]}
    >
      <View style={styles.row}>
        <Text variant="strong" tone={toast.failed ? "danger" : "text"} style={styles.text}>
          {toast.text}
        </Text>
        {toast.more ? null : action}
        <IconButton label={t("close")} onPress={dismiss}>
          <CloseIcon color={colors.textMuted} size={20} />
        </IconButton>
      </View>
      {/* Three buttons do not fit beside the message on a narrow phone. */}
      {toast.more ? (
        <View style={[styles.row, styles.more]}>
          {toast.more.map((chip) => (
            <Button key={chip.label} small label={chip.label} onPress={chip.run} />
          ))}
          <View style={styles.text} />
          {action}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    marginHorizontal: space.m,
    marginBottom: space.s,
    borderWidth: 1,
    borderRadius: radius.card,
    paddingLeft: space.l,
    paddingVertical: space.s,
  },
  row: { flexDirection: "row", alignItems: "center", gap: space.xs },
  more: { gap: space.s, paddingRight: space.m },
  text: { flex: 1 },
});

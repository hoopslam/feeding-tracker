import { Pressable, StyleSheet, Text } from "react-native";
import { useRouter } from "expo-router";

import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { requestSync } from "@/sync/engine";
import { useColors } from "@/ui/theme";

export function SyncBanner() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const signedOut = app.account.phase === "signed-out" && app.account.lastSyncedAt != null;
  const failing = app.account.phase === "error";
  if (!signedOut && !failing) return null;
  const label = translate(app.locale, signedOut ? "syncTapSignIn" : "syncTapRetry");
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        if (signedOut) router.push("/settings");
        else requestSync();
      }}
      style={[styles.bar, { backgroundColor: colors.danger }]}
    >
      <Text style={[styles.label, { color: colors.onFill }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { paddingVertical: 6, paddingHorizontal: 12 },
  label: { fontWeight: "700", fontSize: 13, textAlign: "center" },
});

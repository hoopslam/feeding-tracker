import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { useAccount } from "@/state/account";
import { useT } from "@/state/settings";
import { syncChipState } from "@/state/syncChip";
import { AttentionIcon, PhoneOnlyIcon, SyncedIcon, WaitingIcon } from "@/ui/icons";
import { Text } from "@/ui/text";
import { radius, space, TOUCH, useColors } from "@/ui/theme";

/** Says whether the other phone has this log. Opens the details. */
export function SyncChip() {
  const account = useAccount();
  const router = useRouter();
  const colors = useColors();
  const t = useT();
  const state = syncChipState(account);
  const [Icon, label] =
    state.kind === "local"
      ? ([PhoneOnlyIcon, t("chipLocal")] as const)
      : state.kind === "waiting"
        ? ([WaitingIcon, state.pending > 0 ? t("chipWaiting", { count: state.pending }) : t("chipConnecting")] as const)
        : state.kind === "synced"
          ? ([SyncedIcon, t("chipSynced")] as const)
          : ([AttentionIcon, t("chipAttention")] as const);
  const tone = state.kind === "attention" ? "danger" : "textMuted";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={t("opensSharing")}
      onPress={() => router.push("/sharing")}
      style={styles.touch}
    >
      <View style={[styles.chip, { borderColor: state.kind === "attention" ? colors.danger : colors.border }]}>
        <Icon color={colors[tone]} size={16} />
        <Text variant="label" tone={tone} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  touch: { minHeight: TOUCH, justifyContent: "center", flexShrink: 0 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    borderWidth: 1,
    borderRadius: radius.round,
    paddingHorizontal: space.m,
    paddingVertical: 6,
  },
});

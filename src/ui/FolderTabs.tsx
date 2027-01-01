import { Pressable, StyleSheet, View } from "react-native";

import { useT } from "@/state/settings";
import { BottleIcon, DiaperIcon, SleepIcon } from "@/ui/icons";
import { Text, type Tone } from "@/ui/text";
import { radius, space, TOUCH, useColors, type Colors } from "@/ui/theme";

export type FolderKind = "all" | "feed" | "change" | "sleep";

const LOOK = {
  all: { Icon: null, fill: "surface", text: "text", muted: "textMuted" },
  feed: { Icon: BottleIcon, fill: "feedSoft", text: "feedText", muted: "feedMuted" },
  change: { Icon: DiaperIcon, fill: "changeSoft", text: "changeText", muted: "changeMuted" },
  sleep: { Icon: SleepIcon, fill: "sleepSoft", text: "sleepText", muted: "sleepMuted" },
} as const;

/** Half see-through, so a closed tab is a fainter version of its color. */
const CLOSED_ALPHA = "80";

/** The color of the open tab. The panel under the tabs has the same one. */
export function folderFill(colors: Colors, kind: FolderKind): string {
  return colors[LOOK[kind].fill];
}

/** The tone for quieter text on that color. */
export function folderMuted(kind: FolderKind): Tone {
  return LOOK[kind].muted;
}

/** Tabs along the top of a panel. The open one and the panel are one shape, like a paper folder. */
export function FolderTabs<T extends FolderKind>({
  tabs,
  tab,
  onTab,
  running,
}: {
  tabs: readonly T[];
  tab: T;
  onTab: (tab: T) => void;
  /** Said by screen readers on the tab whose timer runs. */
  running?: FolderKind;
}) {
  const colors = useColors();
  const t = useT();
  const narrow = tabs.length > 3;
  return (
    <View accessibilityRole="tablist" style={styles.tabs}>
      {tabs.map((kind) => {
        const { Icon, text, muted } = LOOK[kind];
        const selected = kind === tab;
        const tone = selected ? text : muted;
        return (
          <Pressable
            key={kind}
            accessibilityRole="tab"
            accessibilityLabel={kind === running ? `${t(kind)}, ${t("inProgress")}` : t(kind)}
            accessibilityState={{ selected }}
            onPress={() => onTab(kind)}
            style={[
              styles.tab,
              selected ? styles.selected : null,
              { backgroundColor: `${folderFill(colors, kind)}${selected ? "" : CLOSED_ALPHA}` },
            ]}
          >
            {Icon ? <Icon color={colors[tone]} size={narrow ? 16 : 20} /> : null}
            <Text variant={narrow ? "label" : "strong"} tone={tone} numberOfLines={1} maxFontSizeMultiplier={1.3}>
              {t(kind)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: "row", alignItems: "flex-end", gap: space.xs },
  tab: {
    flex: 1,
    minHeight: TOUCH,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
    paddingHorizontal: space.xs,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
  },
  // Reaches a little into the panel, so no gap shows between them.
  selected: { minHeight: TOUCH + space.xs + 1, marginBottom: -1 },
});

import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { formatDayHeading } from "@/i18n/format";
import { useSettings, useT, type EntryTab } from "@/state/settings";
import { PlusIcon } from "@/ui/icons";
import { Text } from "@/ui/text";
import { radius, space, TOUCH, useColors } from "@/ui/theme";

const ADD = {
  feed: { what: "addFeed", path: "/feed/new" },
  change: { what: "addChange", path: "/diaper/new" },
  sleep: { what: "addSleep", path: "/sleep/new" },
  tummy: { what: "addTummy", path: "/tummy/new" },
} as const;

/**
 * The name of a day over its entries, and a button that adds one to that day. Every day has its
 * own, so that it reads as "add to this day" and not as "start one now".
 */
export function DayHeader({ day, today, kind }: { day: string; today: string; kind: EntryTab }) {
  const router = useRouter();
  const { locale } = useSettings();
  const colors = useColors();
  const t = useT();
  const { what, path } = ADD[kind];
  const name = formatDayHeading(day, today, locale);
  return (
    <View style={styles.row}>
      <Text variant="heading" accessibilityRole="header" style={styles.day}>
        {name}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("addToDay", { what: t(what), day: name })}
        onPress={() => router.push(day === today ? path : `${path}?day=${day}`)}
        hitSlop={{ top: (TOUCH - HEIGHT) / 2, bottom: (TOUCH - HEIGHT) / 2 }}
        style={({ pressed }) => [styles.add, { backgroundColor: colors.control, opacity: pressed ? 0.6 : 1 }]}
      >
        <PlusIcon color={colors.text} size={16} />
        <Text variant="label" maxFontSizeMultiplier={1.5}>
          {t("add")}
        </Text>
      </Pressable>
    </View>
  );
}

const HEIGHT = 34;

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.m, marginTop: space.l, marginBottom: space.xs },
  day: { flex: 1 },
  add: {
    minHeight: HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    borderRadius: radius.round,
    paddingLeft: space.m,
    paddingRight: space.l,
  },
});

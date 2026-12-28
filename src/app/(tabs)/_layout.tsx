import { Tabs } from "expo-router/js-tabs";
import { Platform, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { MessageKey } from "@/i18n";
import { useT } from "@/state/settings";
import { TAB_ICONS } from "@/ui/icons";
import { TAB_BAR_HEIGHT } from "@/ui/tabs";
import { fontFamily, useColors } from "@/ui/theme";

const TABS: readonly { name: string; title: MessageKey; icon: keyof typeof TAB_ICONS }[] = [
  { name: "index", title: "tabHome", icon: "home" },
  { name: "history", title: "tabLogs", icon: "history" },
  { name: "growth", title: "tabData", icon: "growth" },
  { name: "care", title: "tabCare", icon: "care" },
  { name: "settings", title: "settings", icon: "settings" },
];

export default function TabLayout() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const t = useT();
  return (
    <Tabs
      safeAreaInsets={{ bottom: 0 }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.feedText,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: TAB_BAR_HEIGHT + insets.bottom,
          paddingBottom: insets.bottom,
          paddingTop: 4,
        },
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600", fontFamily: fontFamily.semibold },
        // On web a tab is a link, and only the navigator's own button keeps a press from reloading the page.
        tabBarButton:
          Platform.OS === "web"
            ? undefined
            : ({ ref: _ref, ...props }) => (
                <Pressable {...props} android_ripple={{ color: "transparent", borderless: false, radius: 0 }} />
              ),
      }}
    >
      {TABS.map(({ name, title, icon }) => {
        const Icon = TAB_ICONS[icon];
        return (
          <Tabs.Screen
            key={name}
            name={name}
            options={{
              title: t(title),
              tabBarIcon: ({ color, size }) => <Icon color={String(color)} size={size} />,
            }}
          />
        );
      })}
    </Tabs>
  );
}

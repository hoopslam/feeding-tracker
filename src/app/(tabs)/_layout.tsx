import { Pressable } from "react-native";
import { Tabs } from "expo-router/js-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { TabIcon } from "@/ui/icons";
import { useColors } from "@/ui/theme";

export default function TabLayout() {
  const { locale } = useApp();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const bottom = insets.bottom;
  return (
    <Tabs
      safeAreaInsets={{ bottom: 0 }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.bg,
          borderTopColor: colors.line,
          borderTopWidth: 1,
          height: 56 + bottom,
          paddingBottom: bottom,
          paddingTop: 4,
        },
        tabBarLabelStyle: { fontSize: 13, fontWeight: "700", fontFamily: "PlusJakartaSans_700Bold" },
        tabBarButton: ({ ref: _ref, ...props }) => (
          <Pressable {...props} android_ripple={{ color: "transparent", borderless: false, radius: 0 }} />
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: translate(locale, "tabLog"),
          tabBarIcon: ({ color, size }) => <TabIcon name="home" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: translate(locale, "tabHistory"),
          tabBarIcon: ({ color, size }) => <TabIcon name="history" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="growth"
        options={{
          title: translate(locale, "tabGrowth"),
          tabBarIcon: ({ color, size }) => <TabIcon name="growth" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="care"
        options={{
          title: translate(locale, "tabCare"),
          tabBarIcon: ({ color, size }) => <TabIcon name="care" color={String(color)} size={size} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: translate(locale, "settings"),
          tabBarIcon: ({ color, size }) => <TabIcon name="settings" color={String(color)} size={size} />,
        }}
      />
    </Tabs>
  );
}

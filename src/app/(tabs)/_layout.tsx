import { Tabs } from "expo-router/js-tabs";

import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { useColors } from "@/ui/theme";

export default function TabLayout() {
  const { locale } = useApp();
  const colors = useColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primaryStrong,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.bg,
          borderTopColor: colors.line,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: { fontSize: 13, fontWeight: "700" },
      }}
    >
      <Tabs.Screen name="index" options={{ title: translate(locale, "tabLog") }} />
      <Tabs.Screen name="history" options={{ title: translate(locale, "tabHistory") }} />
      <Tabs.Screen name="growth" options={{ title: translate(locale, "tabGrowth") }} />
      <Tabs.Screen name="care" options={{ title: translate(locale, "tabCare") }} />
    </Tabs>
  );
}

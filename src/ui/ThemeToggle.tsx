import { Pressable, StyleSheet } from "react-native";

import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { MoonIcon, SunIcon } from "@/ui/icons";
import { useColors, useThemeMode } from "@/ui/theme";

export function ThemeToggle() {
  const app = useApp();
  const mode = useThemeMode();
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const next = mode === "day" ? "night" : "day";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(mode === "day" ? "themeDay" : "themeNight")}
      onPress={() => void app.setTheme(next)}
      style={[styles.button, { borderColor: colors.line, backgroundColor: colors.card }]}
    >
      {mode === "day" ? <SunIcon color={colors.secondary} /> : <MoonIcon color={colors.primary} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});

import { useActions } from "@/state/actions";
import { useSettings, useT } from "@/state/settings";
import { IconButton } from "@/ui/controls";
import { MoonIcon, SunIcon } from "@/ui/icons";
import { useColors, useThemeChoice } from "@/ui/theme";

/** Shows the current theme and switches to the other one. */
export function ThemeToggle() {
  const { setTheme } = useSettings();
  const actions = useActions();
  const theme = useThemeChoice();
  const colors = useColors();
  const t = useT();
  const day = theme === "day";
  return (
    <IconButton
      bordered
      label={t(day ? "switchToNight" : "switchToDay")}
      onPress={() => void actions.attempt(() => setTheme(day ? "night" : "day"))}
    >
      {day ? <SunIcon color={colors.text} /> : <MoonIcon color={colors.text} />}
    </IconButton>
  );
}

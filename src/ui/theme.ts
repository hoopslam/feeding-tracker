import { useSyncExternalStore } from "react";
import type { TextStyle } from "react-native";

/**
 * Day is Lavender Haze and Night is Midnight Amber. Day stays well below white, to be easy on
 * the eyes, and its fills are a little deeper to stand out. Every color in the app is named here.
 *
 * `feed`, `change`, and `sleep` are fills and marks; `onAccent` is the label on them.
 * The `*Soft` colors fill the folder tabs and the panel under them, and
 * `*Muted` is the quieter text on them, where the plain gray would clash.
 * `*Mark` is for charts that draw the three together, where the softer fills look too alike.
 * By day the yellow is under 3:1, because a darker one is brown, so its values are also written.
 * `control` fills the buttons that are not the main one, and `dangerSoft` the ones that delete.
 * Yellow, green, and blue are too light to read as text by day, so colored text uses the
 * `*Text` pair. `theme.test.ts` checks the contrast of every pair the screens draw.
 */
const shared = {
  onAccent: "#1A140C",
  pill: "#2B302C",
  onPill: "#FAF5EC",
  shadow: "#000000",
  stoolYellow: "#E2B340",
  stoolGreen: "#7A8F3A",
  stoolBrown: "#8D5A32",
  stoolBlack: "#241F1C",
  stoolRed: "#C44536",
  stoolWhite: "#F4F1E8",
} as const;

const day = {
  ...shared,
  feed: "#DFA53A",
  change: "#5A9A6E",
  sleep: "#5A8DBD",
  feedMark: "#CC8400",
  changeMark: "#1E8C5A",
  sleepMark: "#3A6BC8",
  feedSoft: "#EBD9AE",
  changeSoft: "#BBD8C4",
  sleepSoft: "#B9CFE6",
  feedMuted: "#5E4D26",
  changeMuted: "#38543F",
  sleepMuted: "#374E68",
  bg: "#D3CFE0",
  surface: "#E4E1EC",
  text: "#262133",
  textMuted: "#564F68",
  border: "rgba(38,33,51,0.14)",
  outline: "rgba(38,33,51,0.36)",
  feedText: "#6B4808",
  changeText: "#2B5A3E",
  sleepText: "#284F76",
  changeDirty: "#2B5A3E",
  danger: "#8A2A2C",
  control: "#BDB5D4",
  dangerSoft: "#E9C6CB",
  contrastPaper: "#E8E0D0",
} as const;

const night: Colors = {
  ...shared,
  feed: "#E6B85C",
  change: "#6BA37C",
  sleep: "#6B9AC4",
  feedMark: "#C98E2B",
  changeMark: "#2FA36B",
  sleepMark: "#5A86E8",
  // All the same as `surface`. By night the marks and labels carry the color.
  feedSoft: "#1D182B",
  changeSoft: "#1D182B",
  sleepSoft: "#1D182B",
  feedMuted: "#D6BFA8",
  changeMuted: "#A9CBB8",
  sleepMuted: "#AFC4E2",
  bg: "#13101D",
  surface: "#1D182B",
  text: "#E8DFD3",
  textMuted: "#A39BB2",
  border: "rgba(232,223,211,0.08)",
  outline: "rgba(232,223,211,0.28)",
  feedText: "#E6B85C",
  changeText: "#85BC97",
  sleepText: "#8AB4DC",
  changeDirty: "#B9D8C2",
  danger: "#E7A3A8",
  control: "#352D4D",
  dangerSoft: "#45222F",
  contrastPaper: "#C4B8A4",
};

export type Colors = { readonly [Key in keyof typeof day]: string };
export type ThemeChoice = "day" | "night";

export const palette: Record<ThemeChoice, Colors> = { day, night };

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 32 } as const;

export const radius = { control: 12, card: 16, round: 999 } as const;

/** Smallest touch target, in dp. */
export const TOUCH = 44;

export const fontFamily = {
  regular: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  semibold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
} as const;

/** The weight is kept beside the family because Hangul falls back to the system font. */
export const type = {
  hero: { fontFamily: fontFamily.bold, fontWeight: "700", fontSize: 40, lineHeight: 48, letterSpacing: -1 },
  title: { fontFamily: fontFamily.bold, fontWeight: "700", fontSize: 26, lineHeight: 32, letterSpacing: -0.4 },
  heading: { fontFamily: fontFamily.bold, fontWeight: "700", fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fontFamily.regular, fontWeight: "400", fontSize: 16, lineHeight: 23 },
  strong: { fontFamily: fontFamily.semibold, fontWeight: "600", fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fontFamily.regular, fontWeight: "400", fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fontFamily.semibold, fontWeight: "600", fontSize: 13, lineHeight: 18 },
} as const satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;

/** Night is the default for a new install. Older builds saved light, system, dark, and amber. */
export function migrateTheme(saved: string | null | undefined): ThemeChoice {
  return saved === "day" || saved === "light" || saved === "system" ? "day" : "night";
}

let choice: ThemeChoice = "night";
const listeners = new Set<() => void>();

export function setThemeChoice(next: ThemeChoice): void {
  choice = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(subscribe, () => choice, () => choice);
}

export function useColors(): Colors {
  return palette[useThemeChoice()];
}

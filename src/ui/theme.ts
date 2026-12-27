import { useSyncExternalStore } from "react";
import type { TextStyle } from "react-native";

/**
 * Day is Warm Cream and Night is Midnight Amber. Every color in the app is named here.
 *
 * `feed`, `change`, and `sleep` are fills and marks; `onAccent` is the label on them.
 * Yellow, green, and blue are too light to read as text on cream, so colored text uses the
 * `*Text` pair. `theme.test.ts` checks the contrast of every pair the screens draw.
 */
const shared = {
  feed: "#E6B85C",
  change: "#6BA37C",
  sleep: "#6B9AC4",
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
  bg: "#F3ECE1",
  surface: "#FAF5EC",
  text: "#2B302C",
  textMuted: "#5F6962",
  border: "rgba(43,48,44,0.09)",
  outline: "rgba(43,48,44,0.32)",
  feedText: "#7A5410",
  changeText: "#37664A",
  sleepText: "#315C85",
  changeDirty: "#37664A",
  danger: "#8E3030",
  contrastPaper: "#E8E0D0",
} as const;

const night: Colors = {
  ...shared,
  bg: "#13101D",
  surface: "#1D182B",
  text: "#E8DFD3",
  textMuted: "#A39BB2",
  border: "rgba(232,223,211,0.08)",
  outline: "rgba(232,223,211,0.28)",
  feedText: "#E6B85C",
  changeText: "#6BA37C",
  sleepText: "#6B9AC4",
  changeDirty: "#B9D8C2",
  danger: "#E7A3A8",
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
  display: { fontFamily: fontFamily.bold, fontWeight: "700", fontSize: 56, lineHeight: 64, letterSpacing: -1.5 },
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

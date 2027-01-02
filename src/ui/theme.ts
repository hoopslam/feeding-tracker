import { useSyncExternalStore } from "react";
import type { TextStyle } from "react-native";

/**
 * Day is a peach nursery in the sun, and Night is a cartoon sky in moonlight. Every color in the
 * app is named here.
 *
 * `feed`, `change`, `sleep`, and `tummy` are fills and marks; `onAccent` is the label on them.
 * A `*Lip` is the darker edge under a button, which makes it look puffy.
 * The `*Soft` colors fill the folder tabs and the panel under them, and
 * `*Muted` is the quieter text on them, where the plain gray would clash.
 * `*Mark` is for charts that draw them together, where the softer fills look too alike.
 * By day the yellow is under 3:1, because a darker one is brown, so its values are also written.
 * `control` fills the buttons that are not the main one, and `dangerSoft` the ones that delete.
 * `cloud` and `hill` are the scenery behind the text, so they stay close to `bg`.
 * Yellow, green, blue, and pink are too light to read as text by day, so colored text uses the
 * `*Text` pair. `theme.test.ts` checks the contrast of every pair the screens draw.
 */
const shared = {
  onAccent: "#33203F",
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
  feed: "#FFBE4D",
  feedLip: "#E89A1E",
  change: "#6FD69C",
  changeLip: "#3FAE72",
  sleep: "#9FA8FF",
  sleepLip: "#7079E0",
  tummy: "#F08CCB",
  tummyLip: "#CC5FA4",
  feedMark: "#E88A00",
  changeMark: "#1C9960",
  sleepMark: "#5B62E6",
  tummyMark: "#C23A92",
  feedSoft: "#FFE3A0",
  changeSoft: "#BFF0D0",
  sleepSoft: "#D9DBFF",
  tummySoft: "#FBD0EA",
  feedMuted: "#70480A",
  changeMuted: "#22593C",
  sleepMuted: "#484393",
  tummyMuted: "#7A2C60",
  bg: "#FFE4DA",
  surface: "#FFF4EC",
  text: "#4B2A45",
  textMuted: "#7B4F68",
  border: "rgba(226,120,120,0.26)",
  outline: "rgba(150,70,100,0.42)",
  feedText: "#824900",
  changeText: "#17633C",
  sleepText: "#443DA6",
  tummyText: "#8A2368",
  changeDirty: "#17633C",
  danger: "#AE1F3E",
  control: "#FFC9D2",
  controlLip: "#F09FB0",
  dangerSoft: "#FFD3CC",
  dangerLip: "#F0A79D",
  pill: "#5A3354",
  onPill: "#FFF1E8",
  cloud: "#FFF0E8",
  hill: "#FFD6CC",
  orb: "#FFD15C",
  orbShade: "#FFB938",
  contrastPaper: "#E8E0D0",
} as const;

const night: Colors = {
  ...shared,
  feed: "#FFD36B",
  feedLip: "#C6923A",
  change: "#62BC92",
  changeLip: "#3F9170",
  sleep: "#8DB4FF",
  sleepLip: "#5A7DCB",
  tummy: "#F59AD3",
  tummyLip: "#B9609A",
  feedMark: "#E0A032",
  changeMark: "#3DB981",
  sleepMark: "#6C93F8",
  tummyMark: "#DE6DB5",
  // Tinted a little. By night the marks and labels carry most of the color.
  feedSoft: "#35305A",
  changeSoft: "#213F5B",
  sleepSoft: "#28377A",
  tummySoft: "#4A2A63",
  feedMuted: "#E8CFA6",
  changeMuted: "#ABDCC9",
  sleepMuted: "#BCD0FA",
  tummyMuted: "#F0C0E0",
  bg: "#171A42",
  surface: "#24285C",
  text: "#FFF0D9",
  textMuted: "#B3B3DF",
  border: "rgba(170,180,255,0.18)",
  outline: "rgba(190,200,255,0.36)",
  feedText: "#FFD36B",
  changeText: "#86E0B5",
  sleepText: "#A6C6FF",
  tummyText: "#FFA9DC",
  changeDirty: "#D2F7E5",
  danger: "#FFA9B6",
  control: "#3A3F85",
  controlLip: "#282C66",
  dangerSoft: "#55284F",
  dangerLip: "#3B1A3A",
  pill: "#353A80",
  onPill: "#FFF0D9",
  cloud: "#232758",
  hill: "#1E2250",
  orb: "#FFE9A8",
  orbShade: "#F2CF7C",
  contrastPaper: "#C4B8A4",
};

/** The drawn baby. The same in both themes, like a sticker. */
export const sticker = {
  skin: "#FFD9BA",
  skinShade: "#F7BE98",
  cheek: "#FF9FA0",
  hair: "#8A5A44",
  ink: "#4B2A45",
  mouth: "#D9576B",
  tongue: "#FF9DA6",
  white: "#FFFFFF",
  suit: "#8EDDB4",
  suitShade: "#5FC593",
  milk: "#FFF7E8",
  bottle: "#CFE6FF",
  teat: "#FFB25E",
  heart: "#FF7E93",
  star: "#FFE48A",
  cap: "#7C86F0",
  capShade: "#5F68D6",
  blanket: "#AFC4FF",
  blanketShade: "#8AA3F2",
  happySky: "#BDEBFF",
  feedingSky: "#FFD3DC",
  sleepingSky: "#454BA3",
  tummySky: "#FFE0F3",
  mat: "#F08CCB",
  matTop: "#F8B2DE",
  sleepingCloud: "#5E65C2",
} as const;

export type Colors = { readonly [Key in keyof typeof day]: string };
export type ThemeChoice = "day" | "night";

export const palette: Record<ThemeChoice, Colors> = { day, night };

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 32 } as const;

export const radius = { control: 16, card: 24, round: 999 } as const;

/** Smallest touch target, in dp. */
export const TOUCH = 44;

/** How far the darker edge shows under a puffy button. */
export const LIP = 4;

/** Fredoka for what is large and Nunito for what is read. Both are round. */
export const fontFamily = {
  display: "Fredoka_600SemiBold",
  body: "Nunito_500Medium",
  bold: "Nunito_700Bold",
  /** For large numbers. The digits of Fredoka differ in width, so a timer in it would jitter. */
  digits: "Nunito_800ExtraBold",
} as const;

/** The weight is kept beside the family because Hangul falls back to the system font. */
export const type = {
  hero: { fontFamily: fontFamily.display, fontWeight: "600", fontSize: 42, lineHeight: 50 },
  title: { fontFamily: fontFamily.display, fontWeight: "600", fontSize: 27, lineHeight: 33 },
  heading: { fontFamily: fontFamily.display, fontWeight: "600", fontSize: 19, lineHeight: 25 },
  body: { fontFamily: fontFamily.body, fontWeight: "500", fontSize: 16, lineHeight: 23 },
  strong: { fontFamily: fontFamily.bold, fontWeight: "700", fontSize: 16, lineHeight: 23 },
  small: { fontFamily: fontFamily.body, fontWeight: "500", fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fontFamily.bold, fontWeight: "700", fontSize: 13, lineHeight: 18 },
} as const satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;

/** Goes over a large `type` for times and amounts that change in place. */
export const digits = { fontFamily: fontFamily.digits, fontWeight: "800", fontVariant: ["tabular-nums"] } as const satisfies TextStyle;

/** The ones in Fredoka. The rest already have digits of one width. */
export const DISPLAY: readonly TypeVariant[] = ["hero", "title", "heading"];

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

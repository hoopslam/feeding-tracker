import { useSyncExternalStore } from "react";

/**
 * Day (Warm Amber Nursery) and Night (Moonlight & Amber Dim).
 * Older names (bg, card, ink, feed, change, primary) point at these
 * so every screen follows the active theme.
 * Saved "light" and "system" migrate to day. Saved "dark" and "amber" migrate to night.
 */
const daySpec = {
  bgPrimary: "#FAF6EF",
  surface: "#FFFFFF",
  surfaceElevated: "#F3EDE4",
  textPrimary: "#2C2623",
  textSecondary: "#7D7571",
  textInverse: "#FAF6EF",
  borderDefault: "#E6DDD2",
  borderSubtle: "#F3EDE4",
  primaryButton: "#E89838",
  secondary: "#F3BE58",
  success: "#7CA982",
  alert: "#8E3030",
} as const;

const nightSpec = {
  bgPrimary: "#121624",
  surface: "#1C2235",
  surfaceElevated: "#252C42",
  textPrimary: "#E2E8F0",
  textSecondary: "#78829C",
  textInverse: "#121624",
  borderDefault: "#4A4030",
  borderSubtle: "#2A3148",
  primaryButton: "#F4A24B",
  secondary: "#FFE082",
  success: "#7CA982",
  alert: "#E06C75",
} as const;

const FEED = "#F4A24B";
const DIAPER = "#68D391";
const GROWTH = "#F6AD55";
const SLEEP = "#8E9BF0";
const ON_AMBER = "#2C2623";

function build(spec: typeof daySpec | typeof nightSpec) {
  return {
    bgPrimary: spec.bgPrimary,
    surface: spec.surface,
    surfaceElevated: spec.surfaceElevated,
    textPrimary: spec.textPrimary,
    textSecondary: spec.textSecondary,
    textInverse: spec.textInverse,
    borderDefault: spec.borderDefault,
    borderSubtle: spec.borderSubtle,
    primaryButton: spec.primaryButton,
    secondary: spec.secondary,
    success: spec.success,
    feeding: FEED,
    diaper: DIAPER,
    sleep: SLEEP,
    bg: spec.bgPrimary,
    card: spec.surface,
    line: spec.borderDefault,
    ink: spec.textPrimary,
    muted: spec.textSecondary,
    onAccent: ON_AMBER,
    feed: FEED,
    feedStrong: ON_AMBER,
    bottle: FEED,
    bottleStrong: ON_AMBER,
    change: DIAPER,
    changeStrong: ON_AMBER,
    growth: GROWTH,
    growthStrong: spec.textPrimary,
    primary: spec.primaryButton,
    primaryStrong: spec.textPrimary,
    danger: spec.alert,
    dangerSoft: spec.surfaceElevated,
    wash: spec.surfaceElevated,
    bandWide: FEED,
    bandMid: DIAPER,
    bandWideStroke: FEED,
    bandMidStroke: DIAPER,
    stoolYellow: "#E2B340",
    stoolGreen: "#7A8F3A",
    stoolBrown: "#8D5A32",
    stoolBlack: "#241F1C",
    stoolRed: "#C44536",
    stoolWhite: "#F4F1E8",
  };
}

const day = build(daySpec);
const night = build(nightSpec);

export const palette = {
  day,
  night,
  /** @deprecated Alias so older checks still compile. Day is the light theme. */
  light: day,
} as const;

export type Colors = { [Key in keyof typeof palette.day]: string };
export type ThemeChoice = "day" | "night";

/**
 * A saved choice stays. `day` and legacy `light` or `system` stay Day.
 * `night` and legacy `dark` or `amber` stay Night.
 * A missing setting is Night, the default for a new install.
 */
export function migrateTheme(saved: string | null | undefined): ThemeChoice {
  if (saved === "day" || saved === "light" || saved === "system") return "day";
  if (saved === "night" || saved === "dark" || saved === "amber") return "night";
  return "night";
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

export function useThemeMode(): ThemeChoice {
  return useThemeChoice();
}

export function useColors(): Colors {
  return palette[useThemeMode()];
}

export function contrastRatio(left: string, right: string): number {
  const lighter = Math.max(relativeLuminance(left), relativeLuminance(right));
  const darker = Math.min(relativeLuminance(left), relativeLuminance(right));
  return (lighter + 0.05) / (darker + 0.05);
}

function relativeLuminance(hex: string): number {
  const value = Number.parseInt(hex.slice(1), 16);
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

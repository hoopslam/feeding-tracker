import { createContext, createElement, useContext, useSyncExternalStore, type ReactNode } from "react";

/**
 * Day is Sky & Sunshine. Night is Midnight Cream.
 * Older names (bg, card, ink, feed, change, primary) point at these
 * so every screen follows the active theme.
 * Saved "light" and "system" migrate to day. Saved "dark" and "amber" migrate to night.
 * Button labels on yellow and the pastel category fills stay dark.
 * Night cream cards keep dark text. Day cards are white.
 */
const daySpec = {
  bgPrimary: "#EEF7FF",
  surface: "#FFFFFF",
  surfaceAlt: "#FFFFFF",
  surfaceElevated: "#E4F2FC",
  textPrimary: "#263445",
  textSecondary: "#4A6278",
  textOnAlt: "#263445",
  mutedOnAlt: "#4A6278",
  textInverse: "#FFFFFF",
  borderDefault: "#C5D9EC",
  borderAlt: "#C5D9EC",
  borderSubtle: "#E4F2FC",
  primaryButton: "#6FB7F2",
  link: "#6FB7F2",
  secondary: "#FFD966",
  success: "#8FD9A8",
  alert: "#8E3030",
  feeding: "#FF9EAD",
  diaper: "#8FD9A8",
  sleep: "#A99BFF",
  growth: "#FFD966",
} as const;

const nightSpec = {
  bgPrimary: "#141C38",
  surface: "#212B52",
  surfaceAlt: "#F6E9C8",
  surfaceElevated: "#2C3A66",
  textPrimary: "#FFF4DC",
  textSecondary: "#C9C3A8",
  textOnAlt: "#2A2A3A",
  mutedOnAlt: "#5C5648",
  textInverse: "#141C38",
  borderDefault: "#3A4C78",
  borderAlt: "#E4D2A4",
  borderSubtle: "#2C3A66",
  primaryButton: "#FFD966",
  link: "#FFD966",
  secondary: "#FFD966",
  success: "#7EE0B5",
  alert: "#F0A0A8",
  feeding: "#FFB86B",
  diaper: "#7EE0B5",
  sleep: "#9FB0FF",
  growth: "#FFD966",
} as const;

const ON_BUTTON = "#2A2A3A";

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
    link: spec.link,
    secondary: spec.secondary,
    success: spec.success,
    feeding: spec.feeding,
    diaper: spec.diaper,
    sleep: spec.sleep,
    bg: spec.bgPrimary,
    card: spec.surface,
    cardAlt: spec.surfaceAlt,
    line: spec.borderDefault,
    lineAlt: spec.borderAlt,
    ink: spec.textPrimary,
    inkAlt: spec.textOnAlt,
    muted: spec.textSecondary,
    mutedAlt: spec.mutedOnAlt,
    pageCard: spec.surface,
    pageLine: spec.borderDefault,
    pageInk: spec.textPrimary,
    pageMuted: spec.textSecondary,
    onAccent: ON_BUTTON,
    feed: spec.feeding,
    feedStrong: ON_BUTTON,
    bottle: spec.feeding,
    bottleStrong: ON_BUTTON,
    change: spec.diaper,
    changeStrong: ON_BUTTON,
    growth: spec.growth,
    growthStrong: ON_BUTTON,
    primary: spec.primaryButton,
    primaryStrong: ON_BUTTON,
    danger: spec.alert,
    dangerSoft: spec.surfaceElevated,
    wash: spec.surfaceElevated,
    bandWide: spec.feeding,
    bandMid: spec.diaper,
    bandWideStroke: spec.feeding,
    bandMidStroke: spec.diaper,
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

const SurfaceContext = createContext<"primary" | "alt">("primary");

export function SurfaceProvider({ tone, children }: { tone: "primary" | "alt"; children: ReactNode }) {
  return createElement(SurfaceContext.Provider, { value: tone }, children);
}

export function useColors(): Colors {
  const base = palette[useThemeMode()];
  if (useContext(SurfaceContext) !== "alt") return base;
  return { ...base, ink: base.inkAlt, muted: base.mutedAlt, line: base.lineAlt, card: base.cardAlt };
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

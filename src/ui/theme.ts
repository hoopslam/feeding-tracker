import { createContext, createElement, useContext, useSyncExternalStore, type ReactNode } from "react";

/**
 * Day is Warm Cream. Night is Midnight Amber.
 * Older names (bg, card, ink, feed, change, primary) point at these
 * so every screen follows the active theme.
 * Saved "light" and "system" migrate to day. Saved "dark" and "amber" migrate to night.
 * Category buttons use dark labels. Primary actions use onPrimary.
 * Every card uses the surface color. Night elevation is that surface plus a 1px border.
 */
const daySpec = {
  bgPrimary: "#F3ECE1",
  surface: "#FAF5EC",
  surfaceAlt: "#FAF5EC",
  surfaceElevated: "#FAF5EC",
  textPrimary: "#2B302C",
  textSecondary: "#5F6962",
  textOnAlt: "#2B302C",
  mutedOnAlt: "#5F6962",
  textInverse: "#FAF5EC",
  borderDefault: "rgba(43,48,44,0.09)",
  borderAlt: "rgba(43,48,44,0.09)",
  borderSubtle: "rgba(43,48,44,0.09)",
  primaryButton: "#E6B85C",
  onPrimary: "#1A140C",
  link: "#1A140C",
  secondary: "#E6B85C",
  success: "#6BA37C",
  alert: "#8E3030",
  feeding: "#E6B85C",
  diaper: "#6BA37C",
  sleep: "#6B9AC4",
  growth: "#E6B85C",
  contrastPaper: "#E8E0D0",
} as const;

const nightSpec = {
  bgPrimary: "#13101D",
  surface: "#1D182B",
  surfaceAlt: "#1D182B",
  surfaceElevated: "#1D182B",
  textPrimary: "#E8DFD3",
  textSecondary: "#A39BB2",
  textOnAlt: "#E8DFD3",
  mutedOnAlt: "#A39BB2",
  textInverse: "#1A140C",
  borderDefault: "rgba(232,223,211,0.08)",
  borderAlt: "rgba(232,223,211,0.08)",
  borderSubtle: "rgba(232,223,211,0.08)",
  primaryButton: "#E6B85C",
  onPrimary: "#1A140C",
  link: "#E6B85C",
  secondary: "#8DA9C4",
  success: "#749E82",
  alert: "#E7A3A8",
  feeding: "#E6B85C",
  diaper: "#6BA37C",
  sleep: "#6B9AC4",
  growth: "#E6B85C",
  contrastPaper: "#C4B8A4",
} as const;

const ON_BUTTON = "#1A140C";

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
    onPrimary: spec.onPrimary,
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
    contrastPaper: spec.contrastPaper,
    growthStrong: ON_BUTTON,
    primary: spec.primaryButton,
    primaryStrong: ON_BUTTON,
    danger: spec.alert,
    trash: "#D9776F",
    onFill: "#FAF5EC",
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

export const fontFamily = {
  regular: "PlusJakartaSans_400Regular",
  medium: "PlusJakartaSans_500Medium",
  semibold: "PlusJakartaSans_600SemiBold",
  bold: "PlusJakartaSans_700Bold",
} as const;

export function fontForWeight(weight: unknown): string {
  const value = String(weight ?? "400");
  if (value === "700" || value === "800" || value === "900" || value === "bold") return fontFamily.bold;
  if (value === "600" || value === "semibold") return fontFamily.semibold;
  if (value === "500" || value === "medium") return fontFamily.medium;
  return fontFamily.regular;
}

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

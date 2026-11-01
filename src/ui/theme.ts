import { useColorScheme } from "react-native";
import { useSyncExternalStore } from "react";

/**
 * Light and dark tokens from the 1.3.4 palette.
 * Older names (bg, card, ink, feed, change, primary) point at these
 * so every screen follows the active theme.
 */
const lightSpec = {
  bgPrimary: "#FBF9F5",
  surface: "#FFFFFF",
  surfaceElevated: "#F4F1EA",
  textPrimary: "#2D3142",
  textSecondary: "#787D8E",
  textInverse: "#FBF9F5",
  borderDefault: "#EAE7E1",
  borderSubtle: "#F0EDE6",
  primaryButton: "#E8988A",
  feeding: "#7FA9D6",
  diaper: "#7CAE7A",
} as const;

const darkSpec = {
  bgPrimary: "#333945",
  surface: "#3E4554",
  surfaceElevated: "#4A5263",
  textPrimary: "#F2E8D5",
  textSecondary: "#B0B7C6",
  textInverse: "#333945",
  borderDefault: "#454D5D",
  borderSubtle: "#3B4250",
  primaryButton: "#E4AEB1",
  feeding: "#B6CCE1",
  diaper: "#BFD8B8",
} as const;

function build(spec: typeof lightSpec | typeof darkSpec, onButton: string, danger: string) {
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
    feeding: spec.feeding,
    diaper: spec.diaper,
    bg: spec.bgPrimary,
    card: spec.surface,
    line: spec.borderDefault,
    ink: spec.textPrimary,
    muted: spec.textSecondary,
    onAccent: onButton,
    feed: spec.feeding,
    feedStrong: onButton,
    bottle: spec.feeding,
    bottleStrong: onButton,
    change: spec.diaper,
    changeStrong: onButton,
    growth: spec.feeding,
    growthStrong: spec.textPrimary,
    primary: spec.primaryButton,
    primaryStrong: spec.textPrimary,
    danger,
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

export const palette = {
  light: build(lightSpec, lightSpec.textPrimary, "#8E3030"),
  dark: build(darkSpec, darkSpec.textInverse, "#E7B4B4"),
} as const;

export type Colors = { [Key in keyof typeof palette.light]: string };
export type ThemeChoice = "system" | "light" | "dark";

let choice: ThemeChoice = "system";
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

export function useThemeMode(): "light" | "dark" {
  const system = useColorScheme();
  const selected = useThemeChoice();
  return selected === "system" ? (system === "dark" ? "dark" : "light") : selected;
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

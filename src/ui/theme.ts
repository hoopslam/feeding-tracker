import { useColorScheme } from "react-native";
import { useSyncExternalStore } from "react";

/**
 * Soft Light, Slate Dark, and Amber Nightlight tokens.
 * Older names (bg, card, ink, feed, change, primary) point at these
 * so every screen follows the active theme.
 */
const softSpec = {
  bgPrimary: "#F2EFE9",
  surface: "#FAFAFC",
  surfaceElevated: "#E8E4DC",
  textPrimary: "#3A3F50",
  textSecondary: "#7E8394",
  textInverse: "#F2EFE9",
  borderDefault: "#DDD8CF",
  borderSubtle: "#EBE7E0",
  primaryButton: "#D98C7E",
  feeding: "#7D9BC4",
  diaper: "#7A9E78",
} as const;

const amberSpec = {
  bgPrimary: "#1F1A17",
  surface: "#2D2520",
  surfaceElevated: "#3B312B",
  textPrimary: "#F2E3D5",
  textSecondary: "#A8988B",
  textInverse: "#1F1A17",
  borderDefault: "#3D332C",
  borderSubtle: "#2B231D",
  primaryButton: "#E69A5E",
  feeding: "#DBB370",
  diaper: "#9AA072",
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

function build(spec: typeof softSpec | typeof darkSpec | typeof amberSpec, onButton: string, danger: string) {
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
  light: build(softSpec, softSpec.textPrimary, "#8E3030"),
  dark: build(darkSpec, darkSpec.textInverse, "#E7B4B4"),
  amber: build(amberSpec, amberSpec.textInverse, "#E7B4B4"),
} as const;

export type Colors = { [Key in keyof typeof palette.light]: string };
export type ThemeChoice = "system" | "light" | "dark" | "amber";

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

export function useThemeMode(): "light" | "dark" | "amber" {
  const system = useColorScheme();
  const selected = useThemeChoice();
  if (selected === "system") return system === "dark" ? "dark" : "light";
  return selected;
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

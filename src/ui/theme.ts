/**
 * Light newborn palette. Text and button fills are darkened enough for WCAG AA
 * (4.5:1) on cream and white. Soft fills (butter, blush, powder, mint) are for
 * shapes, not for small text.
 */
export const palette = {
  light: {
    bg: "#FBF6F0",
    card: "#FFFFFF",
    ink: "#3A4652",
    muted: "#5A6874",
    line: "#E6DCD2",
    accent: "#1E6484",
    onAccent: "#FFFFFF",
    left: "#1E6484",
    right: "#8E4458",
    bottle: "#1C6E58",
    butter: "#E4C15A",
    danger: "#8A3544",
    bandOuter: "#F4D5DE",
    bandInner: "#D4E7F4",
    median: "#7A6A55",
    point: "#1E6484",
    overdueBg: "#F8E4E6",
    powderSoft: "#E4F1F8",
    mintSoft: "#E3F3EC",
    butterSoft: "#F8E7B0",
  },
} as const;

export type Colors = { [Key in keyof typeof palette.light]: string };

export function useColors(): Colors {
  return palette.light;
}

/** Relative luminance contrast, used to keep the palette at WCAG AA. */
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

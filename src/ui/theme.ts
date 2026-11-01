/**
 * Night palette. The page is warm charcoal. Cards are a step lighter.
 * The five pastels are tiles, buttons, links, and chart marks.
 * `*Strong` is only for text and icons that sit on that activity's pastel.
 * `onAccent` is the dark label used on every pastel fill.
 * `wash` is the chart band so a pastel bar still shows on top of it.
 *
 * feed mint, bottle cream, change pink (diapers), growth lavender, primary sky.
 * Stool swatches are realistic data colors, still tokens so screens do not
 * hardcode them. app.json splash and global.css use the same `bg`.
 */
export const palette = {
  light: {
    bg: "#FFFDF5",
    card: "#FFFFFF",
    line: "#E4DCCE",
    ink: "#333333",
    muted: "#4D4D4D",
    onAccent: "#333333",
    feed: "#CDE5D8",
    feedStrong: "#1B5E3B",
    bottle: "#FEF3B7",
    bottleStrong: "#7A5A10",
    change: "#F8C8C4",
    changeStrong: "#8E3E3A",
    growth: "#BAD4E0",
    growthStrong: "#1E5A78",
    primary: "#F8C8C4",
    primaryStrong: "#8E3E3A",
    danger: "#8E3030",
    dangerSoft: "#FDE8E4",
    wash: "#F4EFE4",
    bandWide: "#CDE5D8",
    bandMid: "#BAD4E0",
    bandWideStroke: "#1B5E3B",
    bandMidStroke: "#1E5A78",
    stoolYellow: "#E2B340",
    stoolGreen: "#7A8F3A",
    stoolBrown: "#8D5A32",
    stoolBlack: "#241F1C",
    stoolRed: "#C44536",
    stoolWhite: "#F4F1E8",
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

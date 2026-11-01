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
  night: {
    bg: "#2A2622",
    card: "#6A6257",
    line: "#F0E0D0",
    ink: "#FFF9F3",
    muted: "#F6E6D6",
    onAccent: "#241C18",
    feed: "#E0F7F2",
    feedStrong: "#1F6B5C",
    bottle: "#FFFBD7",
    bottleStrong: "#7A5A12",
    change: "#FFD6E8",
    changeStrong: "#9A3A63",
    growth: "#E6E1F9",
    growthStrong: "#5B4A9E",
    primary: "#DCEFFF",
    primaryStrong: "#245F8C",
    danger: "#FFE0D8",
    dangerSoft: "#4A3834",
    wash: "#4A433C",
    bandWide: "#7C64C4",
    bandMid: "#2F86C4",
    stoolYellow: "#E2B340",
    stoolGreen: "#7A8F3A",
    stoolBrown: "#8D5A32",
    stoolBlack: "#241F1C",
    stoolRed: "#C44536",
    stoolWhite: "#F4F1E8",
  },
} as const;

export type Colors = { [Key in keyof typeof palette.night]: string };

export function useColors(): Colors {
  return palette.night;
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

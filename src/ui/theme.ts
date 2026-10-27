/**
 * Light-only palette. Each activity is a pastel fill plus a *Strong shade
 * for text, icons, and solid buttons. White `onAccent` sits on those strong
 * fills. Pastels are for tiles and washes, not for small text. Cards are
 * white with a 1px `line`, because the pastels are too close to `bg`.
 *
 * feed mint, bottle cream, change pink (diapers), growth lavender, primary sky.
 */
export const palette = {
  light: {
    bg: "#FAF5EC",
    card: "#FFFFFF",
    line: "#E8DFD3",
    ink: "#33404C",
    muted: "#505C68",
    onAccent: "#FFFFFF",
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
    danger: "#8A3544",
    dangerSoft: "#F8E4E6",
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

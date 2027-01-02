import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { migrateTheme, palette, type Colors } from "@/ui/theme";

type Pair = [foreground: keyof Colors, background: keyof Colors];

const TEXT: Pair[] = [
  ...(["text", "textMuted", "feedText", "changeText", "sleepText", "tummyText", "danger"] as const).flatMap(
    (foreground): Pair[] => [
      [foreground, "bg"],
      [foreground, "surface"],
    ],
  ),
  ...(["feed", "change", "sleep", "tummy"] as const).flatMap((kind): Pair[] => [
    ["text", `${kind}Soft`],
    [`${kind}Muted`, `${kind}Soft`],
    // A closed tab is its fill at half strength over the screen.
    [`${kind}Muted`, "bg"],
    [`${kind}Text`, `${kind}Soft`],
  ]),
  ["onAccent", "feed"],
  ["onAccent", "change"],
  ["onAccent", "sleep"],
  ["onAccent", "tummy"],
  ["onPill", "pill"],
  ["text", "control"],
  ["danger", "dangerSoft"],
  // The scenery is behind the header and the end of a list.
  ...(["text", "textMuted", "feedText"] as const).flatMap((foreground): Pair[] => [
    [foreground, "cloud"],
    [foreground, "hill"],
  ]),
];

/** Icons and chart marks that carry meaning without a label beside them. */
const GRAPHICS: Pair[] = [
  ["feed", "pill"],
  ["sleep", "pill"],
  ["tummy", "pill"],
  ["changeDirty", "surface"],
  ["changeMark", "surface"],
  ["sleepMark", "surface"],
  ["tummyMark", "surface"],
];

describe.each(["day", "night"] as const)("%s contrast", (theme) => {
  const colors = palette[theme];

  it.each(TEXT)("%s on %s is at least 4.5:1", (foreground, background) => {
    expect(contrastRatio(colors[foreground], colors[background])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(GRAPHICS)("%s on %s is at least 3:1", (foreground, background) => {
    expect(contrastRatio(colors[foreground], colors[background])).toBeGreaterThanOrEqual(3);
  });

  it("draws wet and dirty in two different colors", () => {
    expect(contrastRatio(colors.change, colors.changeDirty)).toBeGreaterThanOrEqual(1.8);
  });
});

it("keeps a saved theme and starts new installs on night", () => {
  expect(["day", "light", "system"].map(migrateTheme)).toEqual(["day", "day", "day"]);
  expect(["night", "dark", "amber", null, undefined].map(migrateTheme)).toEqual(Array(5).fill("night"));
});

it("keeps hex colors out of screens and components", () => {
  const root = path.resolve(import.meta.dirname, "..");
  const offenders: string[] = [];
  const color = /["']#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3})["']/g;
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry);
      if (statSync(full).isDirectory()) {
        walk(full);
        continue;
      }
      if (!/\.(ts|tsx)$/.test(entry) || full.endsWith(`${path.sep}theme.ts`)) continue;
      const found = readFileSync(full, "utf8").match(color);
      if (found) offenders.push(`${path.relative(root, full)}: ${found.join(", ")}`);
    }
  };
  walk(root);
  expect(offenders).toEqual([]);
});

/** WCAG 2 contrast ratio of two `#rrggbb` colors. */
function contrastRatio(left: string, right: string): number {
  const [lighter = 0, darker = 0] = [luminance(left), luminance(right)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

function luminance(hex: string): number {
  const value = Number.parseInt(hex.slice(1), 16);
  const [red = 0, green = 0, blue = 0] = [value >> 16, (value >> 8) & 255, value & 255].map((channel) => {
    const srgb = channel / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

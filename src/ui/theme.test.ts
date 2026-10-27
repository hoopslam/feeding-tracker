import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { contrastRatio, palette } from "@/ui/theme";

const colors = palette.night;

const surfaces = ["bg", "card", "dangerSoft", "wash"] as const;
const pastels = ["feed", "bottle", "change", "growth", "primary"] as const;
const pairs: [keyof typeof colors, keyof typeof colors][] = [
  ["feedStrong", "feed"],
  ["bottleStrong", "bottle"],
  ["changeStrong", "change"],
  ["growthStrong", "growth"],
  ["primaryStrong", "primary"],
];

describe("night theme contrast", () => {
  it("keeps ink and muted text at WCAG AA on night surfaces", () => {
    for (const background of surfaces) {
      expect(contrastRatio(colors.ink, colors[background]), `ink on ${background}`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colors.muted, colors[background]), `muted on ${background}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps dark labels and deep shades at WCAG AA on pastel fills", () => {
    for (const fill of pastels) {
      expect(contrastRatio(colors.onAccent, colors[fill]), `onAccent on ${fill}`).toBeGreaterThanOrEqual(4.5);
    }
    for (const [foreground, background] of pairs) {
      expect(contrastRatio(colors[foreground], colors[background]), `${foreground} on ${background}`).toBeGreaterThanOrEqual(
        4.5,
      );
    }
  });

  it("keeps pastels and danger readable on the night page and cards", () => {
    for (const foreground of [...pastels, "danger"] as const) {
      expect(contrastRatio(colors[foreground], colors.bg), `${foreground} on bg`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colors[foreground], colors.card), `${foreground} on card`).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrastRatio(colors.danger, colors.wash), "danger on wash").toBeGreaterThanOrEqual(4.5);
  });

  it("keeps the hairline visible against the page and cards", () => {
    expect(contrastRatio(colors.line, colors.bg)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(colors.line, colors.card)).toBeGreaterThanOrEqual(3);
  });
});

describe("theme tokens are the only colors", () => {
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
        const text = readFileSync(full, "utf8");
        const found = text.match(color);
        if (found) offenders.push(`${path.relative(root, full)}: ${found.join(", ")}`);
      }
    };
    walk(root);
    expect(offenders).toEqual([]);
  });
});

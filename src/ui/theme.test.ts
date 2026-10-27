import { describe, expect, it } from "vitest";

import { contrastRatio, palette } from "@/ui/theme";

const colors = palette.light;

const pastels = ["bg", "card", "feed", "bottle", "change", "growth", "primary", "dangerSoft"] as const;
const strongs = ["feedStrong", "bottleStrong", "changeStrong", "growthStrong", "primaryStrong", "danger"] as const;

describe("pastel theme contrast", () => {
  it("keeps ink and muted text at WCAG AA on every surface", () => {
    for (const background of pastels) {
      expect(contrastRatio(colors.ink, colors[background]), `ink on ${background}`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colors.muted, colors[background]), `muted on ${background}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps white labels at WCAG AA on strong fills", () => {
    for (const fill of strongs) {
      expect(contrastRatio(colors.onAccent, colors[fill]), `onAccent on ${fill}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps strong shades at WCAG AA as text or icons on their pastel and on the page", () => {
    const pairs: [keyof typeof colors, keyof typeof colors][] = [
      ["feedStrong", "feed"],
      ["bottleStrong", "bottle"],
      ["changeStrong", "change"],
      ["growthStrong", "growth"],
      ["primaryStrong", "primary"],
      ["danger", "dangerSoft"],
    ];
    for (const [foreground, background] of pairs) {
      expect(contrastRatio(colors[foreground], colors[background]), `${foreground} on ${background}`).toBeGreaterThanOrEqual(
        4.5,
      );
    }
    for (const foreground of strongs) {
      expect(contrastRatio(colors[foreground], colors.bg), `${foreground} on bg`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colors[foreground], colors.card), `${foreground} on card`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

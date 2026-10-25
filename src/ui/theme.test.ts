import { describe, expect, it } from "vitest";

import { contrastRatio, palette } from "@/ui/theme";

const colors = palette.light;

describe("pastel theme contrast", () => {
  it("keeps text and button labels at WCAG AA", () => {
    const pairs: [string, string][] = [
      [colors.ink, colors.bg],
      [colors.ink, colors.card],
      [colors.muted, colors.bg],
      [colors.muted, colors.card],
      [colors.onAccent, colors.accent],
      [colors.onAccent, colors.left],
      [colors.onAccent, colors.right],
      [colors.onAccent, colors.bottle],
      [colors.onAccent, colors.danger],
      [colors.ink, colors.overdueBg],
      [colors.ink, colors.butterSoft],
      [colors.bg, colors.ink],
    ];
    for (const [foreground, background] of pairs) {
      expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

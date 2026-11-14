import { describe, expect, it } from "vitest";

import { createDiaper, stoolColorAsksPediatrician } from "@/domain/diapers";

describe("diapers", () => {
  it("asks about red, black, and white only", () => {
    expect(stoolColorAsksPediatrician("red")).toBe(true);
    expect(stoolColorAsksPediatrician("black")).toBe(true);
    expect(stoolColorAsksPediatrician("white")).toBe(true);
    expect(stoolColorAsksPediatrician("yellow")).toBe(false);
    expect(stoolColorAsksPediatrician("green")).toBe(false);
    expect(stoolColorAsksPediatrician("brown")).toBe(false);
    expect(stoolColorAsksPediatrician(null)).toBe(false);
  });

  it("drops a color on a pee diaper", () => {
    const row = createDiaper({
      id: "1",
      householdId: "h",
      babyId: "b",
      kind: "pee",
      atIso: "2026-09-01T00:00:00.000Z",
      nowIso: "2026-09-01T00:00:00.000Z",
      poopColor: "yellow",
    });
    expect(row.poopColor).toBeNull();
  });
});

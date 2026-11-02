import { describe, expect, it } from "vitest";

import { createDiaper, dailyDiapers, stoolColorAsksPediatrician } from "@/domain/diapers";
import type { Diaper } from "@/domain/types";

describe("diapers", () => {
  it("counts pee and both as wet, and poop and both as poop", () => {
    const birth = "2026-08-26";
    const rows = dailyDiapers({
      birthDate: birth,
      today: "2026-09-02",
      days: 3,
      diapers: [
        diaper("pee", "2026-09-02T01:00:00.000Z"),
        diaper("both", "2026-09-02T02:00:00.000Z"),
        diaper("poop", "2026-09-02T03:00:00.000Z"),
        diaper("pee", "2026-08-30T01:00:00.000Z"),
      ],
    });
    const last = rows[rows.length - 1];
    expect(last?.wet).toBe(2);
    expect(last?.poop).toBe(2);
    expect(rows.find((row) => row.date === "2026-08-31")).toMatchObject({ wet: 0, poop: 0 });
  });

  it("shows the wet reference only from day 5", () => {
    const rows = dailyDiapers({
      birthDate: "2026-08-26",
      today: "2026-08-31",
      days: 8,
      diapers: [],
    });
    expect(rows.find((row) => row.date === "2026-08-30")?.wetReference).toBeNull();
    expect(rows.find((row) => row.date === "2026-08-31")?.wetReference).toBe(6);
  });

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

function diaper(kind: Diaper["kind"], at: string): Diaper {
  return createDiaper({
    id: at + kind,
    householdId: "h",
    babyId: "b",
    kind,
    atIso: at,
    nowIso: at,
  });
}

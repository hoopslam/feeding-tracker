import { expect, it } from "vitest";

import { POOP_COLORS, stoolColorAsksPediatrician } from "@/domain/diapers";

it("asks about red, black, and white stool only", () => {
  expect(POOP_COLORS.filter(stoolColorAsksPediatrician)).toEqual(["black", "red", "white"]);
  expect(stoolColorAsksPediatrician(null)).toBe(false);
});

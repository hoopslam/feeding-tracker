import { describe, expect, it } from "vitest";

import { latestWeightDelta } from "@/domain/growth";

const birth = "2026-08-26";

describe("latest weight change", () => {
  it("is measured from birth until there are two weigh-ins", () => {
    expect(latestWeightDelta(3200, birth, [])).toMatchObject({ latestG: 3200, deltaG: 0, basis: "birth" });
    expect(latestWeightDelta(3200, birth, [{ measuredOn: "2026-09-02", weightG: 3000 }])).toMatchObject({
      latestG: 3000,
      deltaG: -200,
      basis: "birth",
    });
  });

  it("compares the two newest dates in any input order", () => {
    const delta = latestWeightDelta(3200, birth, [
      { measuredOn: "2026-10-01", weightG: 4500 },
      { measuredOn: "2026-09-01", weightG: 3400 },
      { measuredOn: "2026-09-15", weightG: 4000 },
    ]);
    expect(delta).toMatchObject({ latestG: 4500, deltaG: 500, basis: "previous", previousOn: "2026-09-15" });
  });
});

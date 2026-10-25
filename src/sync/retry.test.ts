import { describe, expect, it } from "vitest";

import { retryDelayMs } from "@/sync/retry";

describe("retryDelayMs", () => {
  it("backs off and then holds", () => {
    expect(retryDelayMs(1)).toBe(1000);
    expect(retryDelayMs(2)).toBe(2000);
    expect(retryDelayMs(3)).toBe(4000);
    expect(retryDelayMs(6)).toBe(32_000);
    expect(retryDelayMs(9)).toBe(32_000);
  });
});

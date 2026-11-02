import { describe, expect, it } from "vitest";

import { inviteCodeFromUrl, inviteLink } from "@/sync/config";

describe("invite links", () => {
  it("reads a code from the query and from the path", () => {
    expect(inviteCodeFromUrl(inviteLink("ab23cd"))).toBe("AB23CD");
    expect(inviteCodeFromUrl("feedinglog://join/k4m7np")).toBe("K4M7NP");
    expect(inviteCodeFromUrl("feedinglog://")).toBeNull();
    expect(inviteCodeFromUrl(null)).toBeNull();
  });
});
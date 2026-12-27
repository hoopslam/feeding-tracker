import { describe, expect, it } from "vitest";

import { authCallbackFromUrl } from "@/sync/authCallback";
import { inviteCodeFromUrl, inviteLink, normalizeInviteCode } from "@/sync/config";

describe("email auth callback", () => {
  it("reads a PKCE code from the query", () => {
    const url = "feedinglog://auth-callback?code=pkce-code-value";
    expect(authCallbackFromUrl(url)).toBe("pkce-code-value");
    expect(inviteCodeFromUrl(url)).toBeNull();
  });

  it("ignores session tokens in the link, which would sign the phone in to the sender's account", () => {
    expect(authCallbackFromUrl("feedinglog://auth-callback#access_token=a&refresh_token=b")).toBeNull();
    expect(authCallbackFromUrl("feedinglog://auth-callback?access_token=a&refresh_token=b")).toBeNull();
  });

  it("ignores other links", () => {
    expect(authCallbackFromUrl("feedinglog://join?code=ABC234")).toBeNull();
    expect(authCallbackFromUrl("https://example.com/auth-callback?code=x")).toBeNull();
    expect(authCallbackFromUrl(null)).toBeNull();
  });
});

describe("invite links", () => {
  it("reads an eight-character code, or six from an older build", () => {
    expect(inviteCodeFromUrl(inviteLink("ab23cdef"))).toBe("AB23CDEF");
    expect(inviteCodeFromUrl(inviteLink("ab23cd"))).toBe("AB23CD");
    expect(inviteCodeFromUrl("feedinglog://join/k4m7np")).toBe("K4M7NP");
    expect(inviteCodeFromUrl("feedinglog://join?x=1&code=k4m7np")).toBe("K4M7NP");
  });

  it("rejects anything else", () => {
    expect(inviteCodeFromUrl("feedinglog://join?code=ABC2345")).toBeNull();
    expect(inviteCodeFromUrl("feedinglog://auth-callback?code=ABCD2345")).toBeNull();
    expect(inviteCodeFromUrl("feedinglog://")).toBeNull();
    expect(inviteCodeFromUrl(null)).toBeNull();
    expect(normalizeInviteCode(" abcd2345 ")).toBe("ABCD2345");
    expect(normalizeInviteCode("ABC-23")).toBeNull();
  });
});

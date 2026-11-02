import { describe, expect, it } from "vitest";

import { authCallbackFromUrl } from "@/sync/authCallback";
import { inviteCodeFromUrl } from "@/sync/config";

describe("email auth callback", () => {
  it("reads a PKCE code from the query", () => {
    const url = "feedinglog://auth-callback?code=pkce-code-value";
    expect(authCallbackFromUrl(url)).toEqual({ kind: "code", code: "pkce-code-value" });
    expect(inviteCodeFromUrl(url)).toBeNull();
  });

  it("reads access and refresh tokens from the fragment", () => {
    const url = "feedinglog://auth-callback#access_token=aaa&refresh_token=bbb&token_type=bearer";
    expect(authCallbackFromUrl(url)).toEqual({
      kind: "session",
      accessToken: "aaa",
      refreshToken: "bbb",
    });
  });

  it("ignores invite links and empty callbacks", () => {
    expect(authCallbackFromUrl("feedinglog://join?code=AB23CD")).toBeNull();
    expect(authCallbackFromUrl("feedinglog://auth-callback")).toBeNull();
    expect(authCallbackFromUrl(null)).toBeNull();
  });
});

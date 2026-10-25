export type AuthCallback =
  | { kind: "code"; code: string }
  | { kind: "session"; accessToken: string; refreshToken: string };

/** Pull a PKCE code or implicit session tokens out of a feedinglog://auth-callback URL. */
export function authCallbackFromUrl(url: string | null): AuthCallback | null {
  if (!url || !/^feedinglog:\/\/auth-callback(?:[/?#]|$)/i.test(url)) return null;
  const [beforeHash, hash = ""] = url.split("#");
  const queryCode = /[?&]code=([^&#]+)/.exec(beforeHash ?? "")?.[1];
  if (queryCode) return { kind: "code", code: decodeURIComponent(queryCode) };
  const fragment = new URLSearchParams(hash);
  const accessToken = fragment.get("access_token");
  const refreshToken = fragment.get("refresh_token");
  if (accessToken && refreshToken) return { kind: "session", accessToken, refreshToken };
  return null;
}

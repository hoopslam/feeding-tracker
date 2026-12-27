/**
 * The one-time code in a `feedinglog://auth-callback?code=` link, or null.
 *
 * Any app or web page can open this link. The code only works together with the PKCE
 * verifier stored on the phone that asked to sign in. Tokens in the link would sign the
 * phone in to whichever account the sender chose, so they are ignored.
 */
export function authCallbackFromUrl(url: string | null): string | null {
  const query = /^feedinglog:\/\/auth-callback\/?\?([^#]*)/i.exec(url ?? "")?.[1];
  return query ? new URLSearchParams(query).get("code") || null : null;
}

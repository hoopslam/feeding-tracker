/**
 * Seoul project "feed tracker". The publishable key is safe to ship in the app.
 * EXPO_PUBLIC_ values override these when the build environment sets them.
 */
export const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? "https://mzcywfgoueflqorpaoil.supabase.co";

export const supabasePublishableKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_vm8sVDnfNksj2j9vKeMwNg_ju_2ivST";

/** Set in app config from EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID. Empty until that value is provided. */
export function googleWebClientId(): string {
  const fromEnv = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ?? "";
  if (fromEnv) return fromEnv;
  const extra = readExtraGoogleId();
  return extra.trim();
}

function readExtraGoogleId(): string {
  try {
    const constants = require("expo-constants") as {
      default?: { expoConfig?: { extra?: { googleWebClientId?: string } } };
      expoConfig?: { extra?: { googleWebClientId?: string } };
    };
    const config = constants.default?.expoConfig ?? constants.expoConfig;
    const value = config?.extra?.googleWebClientId;
    return typeof value === "string" ? value : "";
  } catch {
    return "";
  }
}

export const INVITE_SCHEME = "feedinglog://join?code=";

export function inviteLink(code: string): string {
  return `${INVITE_SCHEME}${code}`;
}

export function inviteCodeFromUrl(url: string | null): string | null {
  if (!url) return null;
  const match = /[?&]code=([A-Za-z0-9]{6})/.exec(url);
  if (match?.[1]) return match[1].toUpperCase();
  const path = /join\/([A-Za-z0-9]{6})/.exec(url);
  return path?.[1] ? path[1].toUpperCase() : null;
}

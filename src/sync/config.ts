/**
 * Seoul project "feed tracker". The publishable key is safe to ship in the app.
 * EXPO_PUBLIC_ values override these when the build environment sets them.
 */
export const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? "https://mzcywfgoueflqorpaoil.supabase.co";

export const supabasePublishableKey =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_vm8sVDnfNksj2j9vKeMwNg_ju_2ivST";

/** Public Google web client ID. The Android OAuth client stays in Google Cloud, not in this app. */
export const googleWebClientId =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ||
  "289670250555-da7sl9j9v5q0glrfctbn9ronl7nf742j.apps.googleusercontent.com";

export function inviteLink(code: string): string {
  return `feedinglog://join?code=${code}`;
}

/** Eight characters, or six from an app build up to 1.3.38. */
export function normalizeInviteCode(code: string): string | null {
  const normalized = code.trim().toUpperCase();
  return /^([A-Z0-9]{6}|[A-Z0-9]{8})$/.test(normalized) ? normalized : null;
}

export function inviteCodeFromUrl(url: string | null): string | null {
  const code = /^feedinglog:\/\/join(?:\/|\/?\?(?:.*&)?code=)([A-Za-z0-9]+)/i.exec(url ?? "")?.[1];
  return code ? normalizeInviteCode(code) : null;
}

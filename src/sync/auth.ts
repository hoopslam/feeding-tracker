import { authCallbackFromUrl } from "@/sync/authCallback";
import { getSupabase } from "@/sync/client";

export const EMAIL_REDIRECT_TO = "feedinglog://auth-callback";

export async function sendEmailCode(email: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithOtp({
    email: email.trim(),
    options: {
      shouldCreateUser: true,
      emailRedirectTo: EMAIL_REDIRECT_TO,
    },
  });
  if (error) throw error;
}

export async function verifyEmailCode(email: string, code: string): Promise<void> {
  const { error } = await getSupabase().auth.verifyOtp({
    email: email.trim(),
    token: code.trim(),
    type: "email",
  });
  if (error) throw error;
}

/** Finish the email link. Returns false when the URL is not an auth callback. */
export async function completeAuthFromUrl(url: string | null): Promise<boolean> {
  const callback = authCallbackFromUrl(url);
  if (!callback) return false;
  const supabase = getSupabase();
  if (callback.kind === "code") {
    const { error } = await supabase.auth.exchangeCodeForSession(callback.code);
    if (error) throw error;
    return true;
  }
  const { error } = await supabase.auth.setSession({
    access_token: callback.accessToken,
    refresh_token: callback.refreshToken,
  });
  if (error) throw error;
  return true;
}

export async function signOutAccount(): Promise<void> {
  const { error } = await getSupabase().auth.signOut();
  if (error) throw error;
}

import { authCallbackFromUrl } from "@/sync/authCallback";
import { getSupabase } from "@/sync/client";
import { disablePush } from "@/sync/push";

const EMAIL_REDIRECT_TO = "feedinglog://auth-callback";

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
  const code = authCallbackFromUrl(url);
  if (!code) return false;
  const { error } = await getSupabase().auth.exchangeCodeForSession(code);
  if (error) throw error;
  return true;
}

export async function signOutAccount(): Promise<void> {
  // First, while the session can still delete this phone's token on the server.
  await disablePush();
  const { error } = await getSupabase().auth.signOut();
  if (error) throw error;
}

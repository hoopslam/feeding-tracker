import { getSupabase } from "@/sync/client";

/**
 * Google is not shown in the app yet.
 * When it is added, obtain an ID token and call this. Email OTP stays the current sign-in.
 */
export async function signInWithGoogleIdToken(idToken: string, nonce?: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithIdToken({
    provider: "google",
    token: idToken,
    nonce,
  });
  if (error) throw error;
}

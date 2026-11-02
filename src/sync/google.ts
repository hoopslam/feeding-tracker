import { getSupabase } from "@/sync/client";

/**
 * Exchange a Google ID token for a Supabase session.
 * The native picker lives in google.native.ts. This file is the web build.
 */
export async function signInWithGoogleIdToken(idToken: string, nonce?: string): Promise<void> {
  const { error } = await getSupabase().auth.signInWithIdToken({
    provider: "google",
    token: idToken,
    nonce,
  });
  if (error) throw error;
}

export async function signInWithGoogle(): Promise<void> {
  throw new Error("Google sign-in is available in the Android app.");
}

export async function signOutGoogle(): Promise<void> {
  // Web has no native Google session.
}

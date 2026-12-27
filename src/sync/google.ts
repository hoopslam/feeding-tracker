/** Web build. The native account picker is in google.native.ts. */
export async function signInWithGoogle(): Promise<void> {
  throw new Error("Google sign-in is available in the Android app.");
}

export async function signOutGoogle(): Promise<void> {
  // Web has no native Google session.
}

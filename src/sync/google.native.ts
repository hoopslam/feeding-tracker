import { GoogleSignin, isErrorWithCode, statusCodes } from "@react-native-google-signin/google-signin";

import { getSupabase } from "@/sync/client";
import { googleWebClientId } from "@/sync/config";

/**
 * Native account picker, then Supabase sign-in with the ID token.
 * The Expo config plugin is not applied: without an iOS client it demands a
 * Firebase google-services file. Android uses the package name and the
 * registered debug SHA-1, plus the web client ID at runtime.
 */
export async function signInWithGoogle(): Promise<void> {
  GoogleSignin.configure({ webClientId: googleWebClientId });
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (response.type === "cancelled") throw new Error("cancelled");
    const idToken = response.data.idToken;
    if (!idToken) throw new Error("Google did not return an ID token.");
    const { error } = await getSupabase().auth.signInWithIdToken({ provider: "google", token: idToken });
    if (error) throw error;
  } catch (caught) {
    if (caught instanceof Error && caught.message === "cancelled") throw caught;
    if (isErrorWithCode(caught) && (caught.code === statusCodes.SIGN_IN_CANCELLED || caught.code === statusCodes.IN_PROGRESS)) {
      throw new Error("cancelled");
    }
    throw caught instanceof Error ? caught : new Error("Google sign-in did not finish.");
  }
}

export async function signOutGoogle(): Promise<void> {
  try {
    GoogleSignin.configure({ webClientId: googleWebClientId });
    await GoogleSignin.signOut();
  } catch {
    // There may be no Google account on this phone.
  }
}

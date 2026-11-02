import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

/** Primary taps. Web has no haptic engine, so this is a no-op there. */
export function tapHaptic(): void {
  if (Platform.OS === "web") return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
}

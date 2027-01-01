import { useIsFocused } from "expo-router";
import { useEffect } from "react";
import { cancelAnimation, Easing, useSharedValue, withRepeat, withTiming, type SharedValue } from "react-native-reanimated";

/**
 * Goes from 0 to 1 again and again, and back in between when `swing` is set. It rests while the
 * screen is not the open one. With "reduce motion" on, Reanimated does not repeat it.
 */
export function useLoop(ms: number, swing = false): SharedValue<number> {
  const value = useSharedValue(0);
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    value.set(0);
    value.set(withRepeat(withTiming(1, { duration: ms, easing: swing ? Easing.inOut(Easing.sin) : Easing.linear }), -1, swing));
    return () => cancelAnimation(value);
  }, [focused, ms, swing, value]);
  return value;
}

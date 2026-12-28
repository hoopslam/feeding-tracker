import { useSyncExternalStore } from "react";
import { AppState, type NativeEventSubscription } from "react-native";

/**
 * One interval shared by every screen that shows the time. Elapsed time is always
 * `now − startedAt`, never a count of ticks. A clock stops while nothing on screen needs it
 * or the app is in the background, and catches up on return.
 */
function createClock(intervalMs: number) {
  const listeners = new Set<() => void>();
  let now = Date.now();
  let timer: ReturnType<typeof setInterval> | undefined;
  let appState: NativeEventSubscription | undefined;

  const tick = () => {
    now = Date.now();
    listeners.forEach((listener) => listener());
  };
  const run = () => {
    clearInterval(timer);
    tick();
    timer = setInterval(tick, intervalMs);
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    if (listeners.size === 1) {
      run();
      appState = AppState.addEventListener("change", (state) => {
        if (state === "active") run();
        else clearInterval(timer);
      });
    }
    return () => {
      listeners.delete(listener);
      if (listeners.size > 0) return;
      clearInterval(timer);
      appState?.remove();
    };
  };

  return () => useSyncExternalStore(subscribe, () => now, () => now);
}

/** Second clock for a running timer. Mount it only while something is running. */
export const useNow = createClock(1000);

/** Clock for "2h 10m since" text, charts, and today's date. */
export const useMinute = createClock(30_000);

import { useEffect, useState } from "react";
import { AppState, type NativeEventSubscription } from "react-native";

/**
 * One shared clock. Elapsed time is always `Date.now() − startedAt`.
 * The 1s ticker runs only while a session is on screen and the app is active.
 */

type Listener = (now: number) => void;

const fastListeners = new Set<Listener>();
const slowListeners = new Set<Listener>();
let fastTimer: ReturnType<typeof setInterval> | null = null;
let slowTimer: ReturnType<typeof setInterval> | null = null;
let appSub: NativeEventSubscription | null = null;
let background = AppState.currentState !== "active";

function stopFast(): void {
  if (!fastTimer) return;
  clearInterval(fastTimer);
  fastTimer = null;
}

function stopSlow(): void {
  if (!slowTimer) return;
  clearInterval(slowTimer);
  slowTimer = null;
}

function ensureFast(): void {
  if (fastTimer || fastListeners.size === 0 || background) return;
  fastTimer = setInterval(() => {
    const now = Date.now();
    for (const listener of fastListeners) listener(now);
  }, 1000);
}

function ensureSlow(): void {
  if (slowTimer || slowListeners.size === 0 || background) return;
  slowTimer = setInterval(() => {
    const now = Date.now();
    for (const listener of slowListeners) listener(now);
  }, 60_000);
}

function watchApp(): void {
  if (appSub) return;
  appSub = AppState.addEventListener("change", (state) => {
    background = state !== "active";
    if (background) {
      stopFast();
      stopSlow();
      return;
    }
    const now = Date.now();
    for (const listener of fastListeners) listener(now);
    for (const listener of slowListeners) listener(now);
    ensureFast();
    ensureSlow();
  });
}

function maybeUnwatch(): void {
  if (fastListeners.size > 0 || slowListeners.size > 0 || !appSub) return;
  appSub.remove();
  appSub = null;
}

/** Live timer clock. Pass false when nothing on this screen is running. */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    fastListeners.add(setNow);
    watchApp();
    ensureFast();
    return () => {
      fastListeners.delete(setNow);
      if (fastListeners.size === 0) stopFast();
      maybeUnwatch();
    };
  }, [active]);
  return now;
}

/** Minute clock for gap text. One interval for every screen that asks. */
export function useCoarseNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    slowListeners.add(setNow);
    watchApp();
    ensureSlow();
    return () => {
      slowListeners.delete(setNow);
      if (slowListeners.size === 0) stopSlow();
      maybeUnwatch();
    };
  }, []);
  return now;
}

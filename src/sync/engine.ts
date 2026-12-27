import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";
import { AppState } from "react-native";

import { getLocalStore } from "@/data/sqliteRepository";
import { getSupabase } from "@/sync/client";
import { inviteLink } from "@/sync/config";
import * as invites from "@/sync/pendingInvite";
import { SYNC_BURST_MS } from "@/sync/queue";
import { createHouseholdWatcher } from "@/sync/realtime";
import { createSupabaseRemote } from "@/sync/supabaseRemote";
import { createSyncEngine, type SyncEngine, type SyncHooks } from "@/sync/syncEngine";

export type { HouseholdChoice, HouseholdMember } from "@/sync/remote";
export type { SyncSnapshot } from "@/sync/syncEngine";

/** Connects the sync engine to the app: Supabase, the network state, and the app's lifecycle. */

let running: Promise<SyncEngine> | null = null;

const isOnline = (state: NetInfoState) => state.isConnected !== false && state.isInternetReachable !== false;

export function startSync(hooks: SyncHooks): () => void {
  const supabase = getSupabase();
  let burst: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;

  const nudge = () => {
    if (!stopped) void starting.then((engine) => engine.nudge());
  };
  /** A burst of edits or realtime events becomes one sync. */
  const nudgeSoon = () => {
    if (burst) clearTimeout(burst);
    burst = setTimeout(nudge, SYNC_BURST_MS);
  };
  const watcher = createHouseholdWatcher(supabase, nudgeSoon);

  const starting = getLocalStore().then((store) => {
    const engine = createSyncEngine({
      store,
      remote: createSupabaseRemote(supabase),
      hooks,
      now: Date.now,
      isOnline: async () => isOnline(await NetInfo.fetch()),
      schedule: (run, delayMs) => {
        const timer = setTimeout(run, delayMs);
        return () => clearTimeout(timer);
      },
      watch: watcher.watch,
    });
    if (!stopped) {
      store.setWriteListener(() => {
        void engine.refreshPending();
        nudgeSoon();
      });
    }
    return engine;
  });
  running = starting;

  const resume = () => {
    void supabase.auth.startAutoRefresh();
    watcher.resubscribe();
    nudge();
  };
  const appState = AppState.addEventListener("change", (state) => {
    if (state === "active") resume();
    else void supabase.auth.stopAutoRefresh();
  });
  let wasOnline = true;
  const stopNetwork = NetInfo.addEventListener((state) => {
    const online = isOnline(state);
    if (online && !wasOnline) resume();
    else if (!online && wasOnline) nudge();
    wasOnline = online;
  });
  const auth = supabase.auth.onAuthStateChange(nudge);
  void supabase.auth.startAutoRefresh();
  nudge();

  return () => {
    stopped = true;
    if (burst) clearTimeout(burst);
    appState.remove();
    stopNetwork();
    auth.data.subscription.unsubscribe();
    void supabase.auth.stopAutoRefresh();
    void getLocalStore().then((store) => store.setWriteListener(null));
    void starting.then((engine) => engine.stop());
    if (running === starting) running = null;
  };
}

function engine(): Promise<SyncEngine> {
  return running ?? Promise.reject(new Error("Sync has not started"));
}

/** Sync without waiting for the result, which arrives through `onStatus`. */
export function requestSync(): void {
  void running?.then((current) => current.nudge());
}

export const syncNow = async (): Promise<void> => (await engine()).syncNow();

// These need only the phone, and a link can arrive before sync starts.
export const rememberInvite = async (code: string): Promise<void> => invites.rememberInvite(await getLocalStore(), code);
export const pendingInvite = async (): Promise<string | null> => invites.pendingInvite(await getLocalStore());
export const clearPendingInvite = async (): Promise<void> => invites.clearPendingInvite(await getLocalStore());

export const acceptInviteCode = async (code: string): Promise<void> => (await engine()).acceptInviteCode(code);

export async function createInvite(): Promise<{ code: string; expiresAt: string; link: string }> {
  const invite = await (await engine()).createInvite();
  return { ...invite, link: inviteLink(invite.code) };
}

export const listMyHouseholds = async () => (await engine()).listMyHouseholds();
export const activateHousehold = async (householdId: string): Promise<void> =>
  (await engine()).activateHousehold(householdId);
export const removeMember = async (userId: string): Promise<void> => (await engine()).removeMember(userId);
export const leaveHousehold = async (): Promise<void> => (await engine()).leaveHousehold();

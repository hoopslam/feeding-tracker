import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";

import { ENTITIES, SYNC_ENTITIES } from "@/data/entities";

const TABLES = [...SYNC_ENTITIES.map((entity) => ENTITIES[entity].table), "household_members"];

/** Tells the engine that something in the household changed. The engine then pulls; the payload is not used. */
export function createHouseholdWatcher(supabase: SupabaseClient, onChange: () => void) {
  let householdId: string | null = null;
  let channel: RealtimeChannel | null = null;

  const subscribe = () => {
    if (channel) void supabase.removeChannel(channel);
    channel = null;
    if (!householdId) return;
    // A unique topic, because the previous channel may still be closing.
    channel = supabase.channel(`household:${householdId}:${Date.now()}`);
    for (const table of TABLES) {
      const filter = `household_id=eq.${householdId}`;
      channel.on("postgres_changes", { event: "*", schema: "public", table, filter }, onChange);
    }
    channel.subscribe();
  };

  return {
    watch(next: string | null): void {
      if (next === householdId) return;
      householdId = next;
      subscribe();
    },
    /** After the app was in the background or offline, when the socket may be dead without knowing it. */
    resubscribe: subscribe,
  };
}

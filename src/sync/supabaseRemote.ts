import type { SupabaseClient } from "@supabase/supabase-js";

import { ENTITIES } from "@/data/entities";
import type { Remote, RemoteRow } from "@/sync/remote";

type Response<T> = { data: T; error: object | null; status: number };

/** PostgREST puts the HTTP status beside the error, not in it. The engine needs both to classify a failure. */
function unwrap<T>({ data, error, status }: Response<T>): T {
  if (error) throw Object.assign(error, { status });
  return data;
}

export function createSupabaseRemote(supabase: SupabaseClient): Remote {
  const table = (entity: keyof typeof ENTITIES) => supabase.from(ENTITIES[entity].table);

  return {
    async currentUser() {
      const { data, error } = await supabase.auth.getSession();
      if (data.session) return { id: data.session.user.id, email: data.session.user.email ?? null };
      if (error) throw error;
      return null;
    },
    async refreshSession() {
      const { error } = await supabase.auth.refreshSession();
      if (error) throw error;
    },

    async listHouseholds(userId) {
      const rows = unwrap(
        await supabase
          .from("household_members")
          .select("household_id, households(name)")
          .eq("user_id", userId)
          .order("joined_at", { ascending: true })
          .overrideTypes<{ household_id: string; households: { name: string } | null }[], { merge: false }>(),
      );
      return (rows ?? []).map((row) => ({ id: row.household_id, name: row.households?.name || "Household" }));
    },
    async listMembers(householdId) {
      const rows = unwrap(
        await supabase
          .from("household_members")
          .select("user_id, role, display_name")
          .eq("household_id", householdId)
          .order("joined_at", { ascending: true }),
      );
      return (rows ?? []).map((row) => ({
        userId: row.user_id as string,
        role: row.role === "owner" ? "owner" : "caregiver",
        displayName: row.display_name as string,
      }));
    },
    async createHousehold(name, displayName) {
      return String(
        unwrap(await supabase.rpc("create_household", { household_name: name, display_name: displayName })),
      );
    },
    async hasBabies(householdId) {
      const rows = unwrap(await supabase.from("babies").select("id").eq("household_id", householdId).limit(1));
      return (rows ?? []).length > 0;
    },
    async createInvite(householdId) {
      const invite = unwrap(await supabase.rpc("create_invite", { hh: householdId })) as {
        code: string;
        expires_at: string;
      };
      return { code: invite.code, expiresAt: invite.expires_at };
    },
    async acceptInvite(code, displayName) {
      return String(unwrap(await supabase.rpc("accept_invite", { invite_code: code, display_name: displayName })));
    },
    async removeMember(householdId, userId) {
      unwrap(await supabase.rpc("remove_member", { hh: householdId, member_id: userId }));
    },
    async leaveHousehold(householdId) {
      unwrap(await supabase.rpc("leave_household", { hh: householdId }));
    },

    async householdRevision(householdId) {
      const row = unwrap(await supabase.from("households").select("sync_revision").eq("id", householdId).single());
      return Number(row?.sync_revision);
    },
    async listRows(entity, householdId, { after, upTo, limit }) {
      return unwrap(
        await table(entity)
          .select("*")
          .eq("household_id", householdId)
          .gt("revision", after)
          .lte("revision", upTo)
          .order("revision", { ascending: true })
          .limit(limit),
      ) as RemoteRow[];
    },
    async readRow(entity, id) {
      return unwrap(await table(entity).select("*").eq("id", id).maybeSingle()) as RemoteRow | null;
    },
    async insertRow(entity, values) {
      return unwrap(await table(entity).insert(values).select("*").single()) as RemoteRow;
    },
    async updateRow(entity, id, revision, values) {
      return unwrap(
        await table(entity).update(values).eq("id", id).eq("revision", revision).select("*").maybeSingle(),
      ) as RemoteRow | null;
    },
  };
}

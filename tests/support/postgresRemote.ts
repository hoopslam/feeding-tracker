import { ENTITIES } from "@/data/entities";
import type { Remote, RemoteRow, SyncUser } from "@/sync/remote";

import { value, type TestServer } from "./server";

/**
 * The engine's `Remote` on the test Postgres, one transaction per call and always as the
 * signed-in user, so row level security applies. Rows come back as JSON, as PostgREST
 * sends them. `supabaseRemote.ts` is the production version of this file.
 */
export function createPostgresRemote(server: TestServer, currentUser: () => SyncUser | null): Remote {
  const request = async <T>(sql: string, params: unknown[] = []): Promise<T[]> => {
    const user = currentUser();
    try {
      const run = (tx: Parameters<Parameters<TestServer["as"]>[1]>[0]) => tx.query<{ result: T }>(sql, params);
      const { rows } = await (user ? server.as(user.id, run) : server.asAnon(run));
      return rows.map((row) => row.result);
    } catch (error) {
      throw Object.assign(error as Error, { status: 400 });
    }
  };
  /** An RPC. Honours `response.status`, which PostgREST turns into an HTTP error after committing. */
  const call = async <T>(sql: string, params: unknown[] = []): Promise<T> => {
    const user = currentUser()!;
    const { result, status } = await server.as(user.id, async (tx) => ({
      result: await value<T>(tx, sql, params),
      status: Number(await value<string>(tx, "select current_setting('response.status', true)")),
    }));
    if (status >= 400) throw Object.assign(new Error((result as { message: string }).message), { status });
    return result;
  };
  const table = (entity: keyof typeof ENTITIES) => `public.${ENTITIES[entity].table}`;

  return {
    currentUser: async () => currentUser(),
    refreshSession: async () => {},
    listHouseholds: (userId) =>
      request(
        `select jsonb_build_object('id', m.household_id, 'name', h.name) as result
         from public.household_members m join public.households h on h.id = m.household_id
         where m.user_id = $1 order by m.joined_at`,
        [userId],
      ),
    listMembers: (householdId) =>
      request(
        `select jsonb_build_object('userId', user_id, 'role', role, 'displayName', display_name) as result
         from public.household_members where household_id = $1 order by joined_at`,
        [householdId],
      ),
    createHousehold: (name, displayName) => call("select public.create_household($1, $2)", [name, displayName]),
    hasBabies: async (householdId) =>
      (await request("select id as result from public.babies where household_id = $1 limit 1", [householdId])).length > 0,
    createInvite: async (householdId) => {
      const invite = await call<{ code: string; expires_at: string }>("select public.create_invite($1::uuid)", [householdId]);
      return { code: invite.code, expiresAt: invite.expires_at };
    },
    acceptInvite: (code, displayName) => call("select public.accept_invite($1, $2)", [code, displayName]),
    removeMember: (householdId, userId) => call("select public.remove_member($1, $2)", [householdId, userId]),
    leaveHousehold: (householdId) => call("select public.leave_household($1)", [householdId]),
    householdRevision: async (householdId) =>
      (await request<number>("select sync_revision::int as result from public.households where id = $1", [householdId]))[0]!,
    listRows: (entity, householdId, { after, upTo, limit }) =>
      request<RemoteRow>(
        `select to_jsonb(t) as result from ${table(entity)} t
         where household_id = $1 and revision > $2 and revision <= $3 order by revision limit $4`,
        [householdId, after, upTo, limit],
      ),
    readRow: async (entity, id) =>
      (await request<RemoteRow>(`select to_jsonb(t) as result from ${table(entity)} t where id = $1`, [id]))[0] ?? null,
    insertRow: async (entity, values) => {
      const columns = Object.keys(values).join(", ");
      const rows = await request<RemoteRow>(
        `with saved as (
           insert into ${table(entity)} (${columns})
           select ${columns} from jsonb_populate_record(null::${table(entity)}, $1::text::jsonb) returning *
         ) select to_jsonb(saved) as result from saved`,
        [JSON.stringify(values)],
      );
      return rows[0]!;
    },
    updateRow: async (entity, id, revision, values) => {
      const changes = Object.keys(values).map((column) => `${column} = sent.${column}`).join(", ");
      const rows = await request<RemoteRow>(
        `with saved as (
           update ${table(entity)} as target set ${changes}
           from jsonb_populate_record(null::${table(entity)}, $1::text::jsonb) as sent
           where target.id = $2 and target.revision = $3 returning target.*
         ) select to_jsonb(saved) as result from saved`,
        [JSON.stringify(values), id, revision],
      );
      return rows[0] ?? null;
    },
  };
}

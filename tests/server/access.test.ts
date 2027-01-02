import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { addBaby, addDiaper, createFamily, join } from "../support/household";
import { startServer, value, type TestServer } from "../support/server";

let server: TestServer;
beforeAll(async () => {
  server = await startServer();
});
afterAll(() => server.close());

const TABLES = ["babies", "feeds", "weights", "heights", "diapers", "sleeps", "tummy_times", "vaccine_records", "todos"];
const count = (user: string, table: string) =>
  server.as(user, (tx) => value<number>(tx, `select count(*)::int from public.${table}`));

describe("row access", () => {
  it("shows a household's rows to its members and to nobody else", async () => {
    const { owner, caregiver, household, baby } = await createFamily(server);
    const outsider = await server.createUser();
    await addDiaper(server, caregiver, household, baby);
    expect(await count(owner, "diapers")).toBe(1);
    expect(await count(caregiver, "diapers")).toBe(1);
    for (const table of ["households", "household_members", "invites", "babies", "diapers"]) {
      expect(await count(outsider, table)).toBe(0);
    }
  });

  it("refuses an outsider's insert and ignores an outsider's update", async () => {
    const { owner, household, baby } = await createFamily(server);
    const outsider = await server.createUser();
    const id = await addDiaper(server, owner, household, baby);
    await expect(addDiaper(server, outsider, household, baby)).rejects.toThrow(/row-level security/);
    const touched = await server.as(outsider, (tx) =>
      tx.query("update public.diapers set note = 'x' where id = $1 returning id", [id]),
    );
    expect(touched.rows).toEqual([]);
  });

  it("refuses a row logged in someone else's name", async () => {
    const { owner, caregiver, household } = await createFamily(server);
    await expect(
      server.as(caregiver, (tx) =>
        tx.query(
          `insert into public.babies (household_id, name, sex, birth_date, birth_weight_g, created_by)
           values ($1, 'x', 'male', '2026-10-01', 3000, $2)`,
          [household, owner],
        ),
      ),
    ).rejects.toThrow(/row-level security/);
  });

  it("gives signed-out callers nothing: no table and no function", async () => {
    for (const table of [...TABLES, "households", "household_members", "invites", "push_tokens", "notification_jobs"]) {
      await expect(server.asAnon((tx) => tx.query(`select 1 from public.${table}`))).rejects.toThrow(/permission denied/);
    }
    const callable = await server.query<{ name: string }>(
      `select proname as name from pg_proc
       where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute')
         and proname not in ('set_updated_at', 'prevent_household_change')
         and not exists (select 1 from pg_depend d where d.objid = pg_proc.oid and d.deptype = 'e')`,
    );
    expect(callable).toEqual([]);
  });

  it("pins the search path of every security definer function", async () => {
    const loose = await server.query(
      `select proname from pg_proc
       where pronamespace = 'public'::regnamespace and prosecdef
         and not coalesce(array_to_string(proconfig, ',') like '%search_path=public, pg_temp%', false)`,
    );
    expect(loose).toEqual([]);
  });

  it("lets a member rename the household and change nothing else on it", async () => {
    const { caregiver, household } = await createFamily(server);
    await server.as(caregiver, (tx) => tx.query("update public.households set name = 'New' where id = $1", [household]));
    for (const change of ["sync_revision = 0", "created_by = auth.uid()"]) {
      await expect(
        server.as(caregiver, (tx) => tx.query(`update public.households set ${change} where id = $1`, [household])),
      ).rejects.toThrow(/permission denied/);
    }
  });

  it("refuses hard deletes", async () => {
    const { owner } = await createFamily(server);
    for (const table of TABLES) {
      await expect(server.as(owner, (tx) => tx.query(`delete from public.${table}`))).rejects.toThrow(/permission denied/);
    }
  });

  it("refuses a row that points at another household's baby", async () => {
    const mine = await createFamily(server);
    const theirs = await createFamily(server);
    await expect(addDiaper(server, mine.owner, mine.household, theirs.baby)).rejects.toThrow(/baby_household_fkey/);
  });
});

describe("tummy times", () => {
  const add = (user: string, household: string, baby: string, by = user) =>
    server.as(user, (tx) =>
      tx.query(
        `insert into public.tummy_times (id, household_id, baby_id, started_at, created_by)
         values (gen_random_uuid(), $1, $2, now(), $3) returning id, revision`,
        [household, baby, by],
      ),
    );

  it("follow the same rules as every other entry", async () => {
    const mine = await createFamily(server);
    const theirs = await createFamily(server);
    expect((await add(mine.owner, mine.household, mine.baby)).rows).toMatchObject([{ revision: 2 }]);
    expect(await count(mine.caregiver, "tummy_times")).toBe(1);
    expect(await count(theirs.owner, "tummy_times")).toBe(0);
    await expect(add(theirs.owner, mine.household, mine.baby)).rejects.toThrow(/row-level security/);
    await expect(add(mine.caregiver, mine.household, mine.baby, mine.owner)).rejects.toThrow(/row-level security/);
    await expect(add(mine.owner, mine.household, theirs.baby)).rejects.toThrow(/baby_household_fkey/);
    const touched = await server.as(theirs.owner, (tx) => tx.query("update public.tummy_times set note = 'x' returning id"));
    expect(touched.rows).toEqual([]);
  });
});

describe("membership", () => {
  const members = (household: string) =>
    server.query<{ user_id: string; role: string }>(
      "select user_id, role from public.household_members where household_id = $1 order by joined_at, user_id",
      [household],
    );
  const remove = (actor: string, household: string, target: string) =>
    server.as(actor, (tx) => tx.query("select public.remove_member($1, $2)", [household, target]));
  const leave = (user: string, household: string) =>
    server.as(user, (tx) => tx.query("select public.leave_household($1)", [household]));

  it("cuts off a removed member at once, open codes and used code included", async () => {
    const { owner, household, baby } = await createFamily(server);
    const guest = await server.createUser();
    const used = await server.as(owner, (tx) =>
      value<{ code: string }>(tx, "select public.create_invite($1::uuid)", [household]),
    );
    await server.as(guest, (tx) => value(tx, "select public.accept_invite($1, 'Guest')", [used.code]));
    const open = await server.as(guest, (tx) =>
      value<{ code: string }>(tx, "select public.create_invite($1::uuid)", [household]),
    );
    await addDiaper(server, guest, household, baby);
    await remove(owner, household, guest);
    expect(await count(guest, "diapers")).toBe(0);
    await expect(addDiaper(server, guest, household, baby)).rejects.toThrow(/row-level security/);
    for (const [code, message] of [
      [used.code, "invite already used"],
      [open.code, "invite not found"],
    ]) {
      const answer = await server.as(guest, (tx) => value(tx, "select public.accept_invite($1, 'Guest')", [code]));
      expect(answer).toMatchObject({ message });
    }
  });

  it("lets only the owner remove someone, and not themselves", async () => {
    const { owner, caregiver, household } = await createFamily(server);
    await expect(remove(caregiver, household, owner)).rejects.toThrow(/only the owner/);
    await expect(remove(owner, household, owner)).rejects.toThrow(/use leave_household/);
  });

  it("hands ownership to the longest-standing caregiver when the owner leaves", async () => {
    const { owner, caregiver, household } = await createFamily(server);
    const later = await server.createUser();
    await join(server, household, owner, later);
    await leave(owner, household);
    expect(await members(household)).toEqual([
      { user_id: caregiver, role: "owner" },
      { user_id: later, role: "caregiver" },
    ]);
  });

  it("does not let the last member orphan the log", async () => {
    const { owner, caregiver, household } = await createFamily(server);
    await leave(caregiver, household);
    await expect(leave(owner, household)).rejects.toThrow(/last member/);
    expect(await members(household)).toEqual([{ user_id: owner, role: "owner" }]);
  });
});

describe("existing cross-household rows", () => {
  it("does not block the migration, and new writes are still checked", async () => {
    const old = await startServer({ until: "20261227" });
    try {
      const [a, b] = [await old.createUser(), await old.createUser()];
      const [mine, theirs] = await Promise.all(
        [a, b].map((user) => old.as(user, (tx) => value<string>(tx, "select public.create_household('x', 'x')"))),
      );
      const foreign = await addBaby(old, b, theirs!);
      const id = await addDiaper(old, a, mine!, foreign);
      await old.migrateRest();
      expect(await old.query("select id from public.diapers")).toEqual([{ id }]);
      await expect(addDiaper(old, a, mine!, foreign)).rejects.toThrow(/baby_household_fkey/);
      const unvalidated = await old.query("select conname from pg_constraint where not convalidated");
      expect(unvalidated).toEqual([{ conname: "diapers_baby_household_fkey" }]);
    } finally {
      await old.close();
    }
  });
});

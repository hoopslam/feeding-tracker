import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { addBaby, addDiaper, createFamily } from "../support/household";
import { startServer, value, type TestServer } from "../support/server";

let server: TestServer;
beforeAll(async () => {
  server = await startServer();
});
afterAll(() => server.close());

const current = (household: string) =>
  server.query<{ sync_revision: number }>("select sync_revision::int from public.households where id = $1", [household])
    .then((rows) => rows[0]!.sync_revision);
const revisionOf = (table: string, id: string) =>
  server.query<{ revision: number }>(`select revision::int from public.${table} where id = $1`, [id])
    .then((rows) => rows[0]!.revision);

describe("household revisions", () => {
  it("numbers inserts and updates across tables in one sequence per household", async () => {
    const mine = await createFamily(server);
    const theirs = await createFamily(server);
    const id = await addDiaper(server, mine.owner, mine.household, mine.baby);
    expect(await revisionOf("babies", mine.baby)).toBe(1);
    expect(await revisionOf("diapers", id)).toBe(2);
    await server.as(mine.caregiver, (tx) => tx.query("update public.babies set name = 'x' where id = $1", [mine.baby]));
    expect(await revisionOf("babies", mine.baby)).toBe(3);
    expect(await current(mine.household)).toBe(3);
    expect(await current(theirs.household)).toBe(1);
  });

  it("ignores a revision sent by a client", async () => {
    const { owner, household, baby } = await createFamily(server);
    await server.as(owner, (tx) => tx.query("update public.babies set revision = 999 where id = $1", [baby]));
    expect(await revisionOf("babies", baby)).toBe(2);
    expect(await current(household)).toBe(2);
  });

  it("leaves no trace of a write that rolled back", async () => {
    const { owner, household, baby } = await createFamily(server);
    const outsider = await server.createUser();
    await expect(addDiaper(server, outsider, household, baby)).rejects.toThrow();
    await addDiaper(server, owner, household, baby);
    expect(await current(household)).toBe(2);
  });

  it("backfills existing rows in updated_at order without restamping them", async () => {
    const old = await startServer({ until: "20261227" });
    try {
      const user = await old.createUser();
      const household = await old.as(user, (tx) => value<string>(tx, "select public.create_household('x', 'x')"));
      const baby = await addBaby(old, user, household);
      const first = await addDiaper(old, user, household, baby);
      const second = await addDiaper(old, user, household, baby);
      await old.as(user, (tx) => tx.query("update public.diapers set note = 'edited' where id = $1", [first]));
      const stamps = () => old.query("select id, updated_at from public.diapers order by id");
      const before = await stamps();
      await old.migrateRest();
      expect(await stamps()).toEqual(before);
      expect(await old.query("select id, revision::int from public.diapers order by revision")).toEqual([
        { id: second, revision: 2 },
        { id: first, revision: 3 },
      ]);
      expect(await old.query("select sync_revision::int from public.households")).toEqual([{ sync_revision: 3 }]);
      await old.migrateRest();
      expect(await old.query("select sync_revision::int from public.households")).toEqual([{ sync_revision: 3 }]);
    } finally {
      await old.close();
    }
  });
});

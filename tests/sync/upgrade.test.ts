import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { migrate } from "@/data/schema";

import { openNodeDatabase } from "../support/nodeDatabase";
import { createPair, createPhone } from "../support/phone";
import { startServer, value, type TestServer } from "../support/server";

const SCHEMA = readFileSync(new URL("../support/phone-1.3.38.sql", import.meta.url), "utf8");
const AT = "2026-12-01T08:00:00.000Z";
let server: TestServer;
beforeAll(async () => {
  server = await startServer();
});
afterAll(() => server.close());

/** A signed-in 1.3.38 phone with a synced baby, and a height and a diaper edit waiting in its outbox. */
async function oldPhone() {
  const [baby, height, diaper] = [randomUUID(), randomUUID(), randomUUID()];
  const user = await server.createUser();
  const household = await server.as(user, (tx) => value<string>(tx, "select public.create_household('Family', 'x')"));
  await server.as(user, (tx) =>
    tx.query(
      `insert into public.babies (id, household_id, name, sex, birth_date, birth_weight_g, created_by)
       values ($1, $2, 'Baby', 'female', '2026-10-01', 3300, $3)`,
      [baby, household, user],
    ),
  );
  await server.as(user, (tx) =>
    tx.query(
      "insert into public.diapers (id, household_id, baby_id, kind, at, created_by) values ($1, $2, $3, 'pee', $4, $5)",
      [diaper, household, baby, AT, user],
    ),
  );
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(SCHEMA);
  const insert = (table: string, row: Record<string, string | number | null>) =>
    sqlite
      .prepare(`insert into ${table} (${Object.keys(row).join()}) values (${Object.keys(row).map(() => "?").join()})`)
      .run(...Object.values(row));
  const stamps = { household_id: household, created_at: AT, updated_at: AT };
  insert("settings", { key: "householdId", value: household });
  insert("settings", { key: `syncCursor:${household}`, value: AT });
  insert("babies", {
    id: baby, name: "Baby", sex: "female", birth_date: "2026-10-01", birth_weight_g: 3300, created_by: user, ...stamps,
  });
  insert("diapers", { id: diaper, baby_id: baby, kind: "poop", at: AT, created_by: user, ...stamps });
  insert("heights", { id: height, baby_id: baby, measured_on: "2026-11-20", height_cm: 52, ...stamps });
  insert("todos", { id: "todo", baby_id: baby, title: "Call the clinic", ...stamps });
  for (const [entity, id] of [["height", height], ["diaper", diaper], ["todo", "todo"]] as const) {
    insert("outbox", { entity, entity_id: id });
  }
  return { sqlite, db: openNodeDatabase(sqlite), user, height, diaper };
}

describe("upgrading a 1.3.38 phone", () => {
  it("uploads what was queued, heights included, and keeps the rows it no longer syncs", async () => {
    const { sqlite, db, user, height, diaper } = await oldPhone();
    const phone = await createPhone(server, { db });
    phone.signIn(user);
    await phone.refresh();
    expect(phone.status.pending).toBe(2);
    expect(await phone.sync()).toMatchObject({ phase: "idle", pending: 0 });
    expect(await server.query("select height_cm from public.heights where id = $1", [height])).toEqual([{ height_cm: 52 }]);
    expect(await server.query("select kind from public.diapers where id = $1", [diaper])).toEqual([{ kind: "poop" }]);
    expect(sqlite.prepare("select title from todos").all().map((row) => row.title)).toEqual(["Call the clinic"]);
    expect(sqlite.prepare("select entity from outbox").all().map((row) => row.entity)).toEqual(["todo"]);
  });

  it("runs once, and a failed step leaves the database as it was", async () => {
    const { sqlite, db } = await oldPhone();
    const version = () => sqlite.prepare("pragma user_version").get()!.user_version;
    const failing = {
      ...db,
      runAsync: async (sql: string) => {
        throw new Error(sql);
      },
    };
    await expect(migrate(failing)).rejects.toThrow(/update outbox/);
    expect(version()).toBe(1);
    expect(sqlite.prepare("pragma table_info(outbox)").all().map((row) => row.name)).not.toContain("version");
    await migrate(db);
    expect(version()).toBe(3);
    await migrate(db);
    expect(version()).toBe(3);
  });

  it("receives tummy times a partner logged before this phone was updated", async () => {
    const { mom, dad, household, baby } = await createPair(server);
    const { id } = await mom.startTummy({ endedAt: mom.nowIso() });
    await mom.addDiaper();
    await mom.sync();
    await dad.sync();
    // Dad's phone as 1.7.0 left it: no table, and a cursor past the rows it could not store.
    await dad.db.execAsync("drop table tummy_times; pragma user_version = 2");
    expect(await dad.store.getSetting(`syncRevision:${household}`)).not.toBe("0");
    const updated = await createPhone(server, { db: dad.db });
    updated.signIn(dad.status.userId);
    expect(await updated.sync()).toMatchObject({ phase: "idle", pending: 0 });
    expect(await updated.repository.listTummies(baby.id)).toMatchObject([{ id }]);
    expect(await updated.repository.listDiapers(baby.id)).toHaveLength(1);
  });

  it("keeps weigh-ins from a build that stored a source with each", async () => {
    const sqlite = new DatabaseSync(":memory:");
    sqlite.exec(`create table weights (id text primary key not null, household_id text not null, baby_id text not null,
      measured_on text not null, weight_g integer not null, source text not null, note text,
      created_at text not null, updated_at text not null, deleted_at text);
      insert into weights values ('w', 'h', 'b', '2026-10-02', 3200, 'home', 'n', '${AT}', '${AT}', null);`);
    await migrate(openNodeDatabase(sqlite));
    expect({ ...sqlite.prepare("select * from weights").get() }).toMatchObject({ id: "w", weight_g: 3200, note: "n" });
    expect(sqlite.prepare("pragma table_info(weights)").all().map((row) => row.name)).not.toContain("source");
  });
});

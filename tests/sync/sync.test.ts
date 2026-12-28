import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createPair, createPhone, dropConnection, once, type Phone } from "../support/phone";
import { startServer, type TestServer } from "../support/server";

let server: TestServer;
beforeAll(async () => {
  server = await startServer();
});
afterAll(() => server.close());

const onServer = async (table: string, id: string) =>
  (await server.query<{ row: Record<string, unknown> }>(`select to_jsonb(t) as row from public.${table} t where id = $1`, [id]))[0]?.row;
const isOpen = <T extends { endedAt: string | null }>(rows: T[]) => rows.filter((row) => row.endedAt === null);

describe("uploading", () => {
  it("uploads heights", async () => {
    const { mom, dad, baby } = await createPair(server);
    const { note, ...stamps } = await mom.addDiaper();
    const height = {
      id: crypto.randomUUID(),
      householdId: stamps.householdId,
      babyId: baby.id,
      measuredOn: "2026-11-30",
      heightCm: 54.5,
      note,
      createdAt: stamps.createdAt,
      updatedAt: stamps.updatedAt,
      deletedAt: null,
    };
    await mom.repository.saveHeight(height);
    await mom.sync();
    await dad.sync();
    expect(await dad.repository.listHeights(baby.id)).toMatchObject([{ measuredOn: "2026-11-30", heightCm: 54.5 }]);
  });

  it("does not repeat a row whose answer was lost, and keeps a partner's edit made since", async () => {
    const { mom, dad } = await createPair(server);
    const { id } = await mom.addDiaper();
    mom.network.after = once("insertRow", dropConnection);
    expect((await mom.sync()).phase).toBe("error");
    await dad.sync();
    await dad.editDiaper(id, { note: "from dad" });
    await dad.sync();
    await mom.editDiaper(id, { kind: "both" });
    expect(await mom.sync()).toMatchObject({ phase: "idle", pending: 0 });
    expect(await onServer("diapers", id)).toMatchObject({ kind: "both", note: "from dad" });
  });

  it("does not lose an update whose answer was lost", async () => {
    const { mom } = await createPair(server);
    const { id } = await mom.addDiaper();
    await mom.sync();
    await mom.editDiaper(id, { note: "x" });
    mom.network.after = once("updateRow", dropConnection);
    expect((await mom.sync()).phase).toBe("error");
    expect(await mom.sync()).toMatchObject({ phase: "idle", pending: 0 });
    expect(await onServer("diapers", id)).toMatchObject({ note: "x" });
  });

  it("keeps an edit made while the row was uploading, and uploads it next", async () => {
    const { mom } = await createPair(server);
    const { id } = await mom.addDiaper();
    mom.network.after = once("insertRow", () => mom.editDiaper(id, { note: "during" }));
    expect((await mom.sync()).pending).toBe(1);
    expect(await mom.repository.getDiaperById(id)).toMatchObject({ note: "during" });
    expect((await mom.sync()).pending).toBe(0);
    expect(await onServer("diapers", id)).toMatchObject({ note: "during" });
  });

  it("keeps an undo that lands while the delete is uploading", async () => {
    const { mom, dad } = await createPair(server);
    const { id } = await mom.addDiaper();
    await mom.sync();
    await mom.editDiaper(id, { deletedAt: mom.nowIso() });
    mom.network.after = once("updateRow", () => mom.editDiaper(id, { deletedAt: null }));
    await mom.sync();
    await mom.sync();
    await dad.sync();
    expect(await mom.repository.getDiaperById(id)).toMatchObject({ deletedAt: null });
    expect(await onServer("diapers", id)).toMatchObject({ deleted_at: null });
    expect(await dad.repository.getDiaperById(id)).toMatchObject({ deletedAt: null });
  });

  it("keeps a partner's merged change when an edit lands during the merge", async () => {
    const { mom, dad } = await createPair(server);
    const { id } = await mom.addDiaper();
    await mom.sync();
    await dad.sync();
    await dad.editDiaper(id, { kind: "poop" });
    await dad.sync();
    // Mom's phone has not pulled Dad's change, so this edit meets it at the server.
    await mom.editDiaper(id, { at: "2026-12-01T07:00:00.000Z" });
    mom.network.after = once("householdRevision", () => mom.editDiaper(id, { note: "a" }));
    mom.network.before = once("readRow", () => mom.editDiaper(id, { note: "b" }));
    await mom.sync();
    await mom.sync();
    const merged = { kind: "poop", note: "b" };
    expect(await onServer("diapers", id)).toMatchObject(merged);
    expect(await mom.repository.getDiaperById(id)).toMatchObject({ ...merged, at: "2026-12-01T07:00:00.000Z" });
  });

  it("postpones a row the server refuses and uploads the rest", async () => {
    const { mom } = await createPair(server);
    const refused = await mom.addDiaper({ kind: "nonsense" as "pee" });
    const fine = await mom.addDiaper();
    expect(await mom.sync()).toMatchObject({ phase: "idle", pending: 1, deferred: 1 });
    expect(await onServer("diapers", refused.id)).toBeUndefined();
    expect(await onServer("diapers", fine.id)).toBeDefined();
  });
});

describe("pulling", () => {
  it("receives a row that a partner commits between two table reads", async () => {
    const { mom, dad } = await createPair(server);
    let late!: { id: string };
    dad.network.after = once(
      "listRows",
      async () => {
        late = await mom.addDiaper();
        await mom.startSleep();
        await mom.sync();
      },
      ([entity]) => entity === "diaper",
    );
    await mom.addDiaper();
    await mom.sync();
    await dad.sync();
    expect(await dad.repository.getDiaperById(late.id)).toBeNull();
    await dad.sync();
    expect(await dad.repository.getDiaperById(late.id)).not.toBeNull();
  });

  it("receives a row that is saved again while the pull is paging", async () => {
    const { mom, dad } = await createPair(server);
    const { id } = await mom.addDiaper();
    await mom.sync();
    dad.network.before = once("listRows", async () => {
      await mom.editDiaper(id, { note: "again" });
      await mom.sync();
    });
    await dad.sync();
    await dad.sync();
    expect(await dad.repository.getDiaperById(id)).toMatchObject({ note: "again" });
  });

  it("pages through more rows than one request returns", async () => {
    const { mom, momId, dad, household, baby } = await createPair(server);
    await server.query(
      `insert into public.diapers (id, household_id, baby_id, kind, at, created_by)
       select gen_random_uuid(), $1, $2, 'pee', now() - interval '1 day', $3 from generate_series(1, 1203)`,
      [household, baby.id, momId],
    );
    await mom.sync();
    await dad.sync();
    expect(await dad.repository.listDiapers(baby.id)).toHaveLength(1203);
  });

  it("resumes after a connection lost halfway", async () => {
    const { mom, dad } = await createPair(server);
    const { id } = await mom.addDiaper();
    await mom.sync();
    dad.network.before = once("listRows", dropConnection, ([entity]) => entity === "diaper");
    expect((await dad.sync()).phase).toBe("error");
    expect((await dad.sync()).phase).toBe("idle");
    expect(await dad.repository.getDiaperById(id)).not.toBeNull();
  });

  it("does not overwrite an edit made while the rows were downloading", async () => {
    const { mom, dad } = await createPair(server);
    const { id } = await mom.addDiaper();
    await mom.sync();
    await dad.sync();
    await mom.editDiaper(id, { kind: "poop" });
    await mom.sync();
    dad.network.after = once("listRows", () => dad.editDiaper(id, { note: "tapped" }), ([entity]) => entity === "diaper");
    expect(await dad.sync()).toMatchObject({ pending: 0 });
    const merged = { kind: "poop", note: "tapped" };
    expect(await dad.repository.getDiaperById(id)).toMatchObject(merged);
    expect(await onServer("diapers", id)).toMatchObject(merged);
  });

  it("reloads the screens only when something changed", async () => {
    const { mom, dad } = await createPair(server);
    await dad.sync();
    const before = dad.reloads;
    await dad.sync();
    await dad.addDiaper();
    await dad.sync();
    expect(dad.reloads).toBe(before);
    await mom.sync();
    await mom.addDiaper();
    await mom.sync();
    await dad.sync();
    expect(dad.reloads).toBe(before + 1);
  });
});

describe("conflicts", () => {
  it("does not bring back a row the partner deleted", async () => {
    const { mom, dad, baby } = await createPair(server);
    const { id } = await mom.addDiaper();
    await mom.sync();
    await dad.sync();
    await dad.repository.softDeleteDiaper(id, dad.nowIso());
    await dad.sync();
    await mom.editDiaper(id, { note: "offline edit" });
    await mom.sync();
    expect(await onServer("diapers", id)).toMatchObject({ deleted_at: expect.any(String) });
    expect(await mom.repository.listDiapers(baby.id)).toEqual([]);
  });

  it("deletes a row the partner edited in the meantime", async () => {
    const { mom, dad, baby } = await createPair(server);
    const { id } = await mom.addDiaper();
    await mom.sync();
    await dad.sync();
    await dad.editDiaper(id, { note: "x" });
    await dad.sync();
    await mom.repository.softDeleteDiaper(id, mom.nowIso());
    await mom.sync();
    await dad.sync();
    expect(await dad.repository.listDiapers(baby.id)).toEqual([]);
  });

  it("combines edits to different fields and lets the later upload win the same field", async () => {
    const { mom, dad } = await createPair(server);
    const { id } = await mom.addDiaper({ note: "start" });
    await mom.sync();
    await dad.sync();
    await dad.editDiaper(id, { note: "dad", at: "2026-12-01T06:00:00.000Z" });
    await mom.editDiaper(id, { note: "mom", kind: "both" });
    await dad.sync();
    await mom.sync();
    await dad.sync();
    for (const phone of [mom, dad]) {
      expect(await phone.repository.getDiaperById(id)).toMatchObject({
        note: "mom",
        kind: "both",
        at: "2026-12-01T06:00:00.000Z",
      });
    }
  });
});

describe("two running timers", () => {
  const start = async (phone: Phone, at: string, kind: "feed" | "sleep") => {
    phone.clock.ms = Date.parse(at);
    return kind === "feed" ? phone.startFeed() : phone.startSleep();
  };

  it("keeps the one started last and ends the other when it started, on both phones", async () => {
    const { mom, dad, baby } = await createPair(server);
    const feed = await start(mom, "2026-12-01T09:00:00.000Z", "feed");
    const sleep = await start(dad, "2026-12-01T09:20:00.000Z", "sleep");
    mom.clock.ms = dad.clock.ms = Date.parse("2026-12-01T15:00:00.000Z");
    for (const phone of [mom, dad, mom, dad]) await phone.sync();
    for (const phone of [mom, dad]) {
      expect(await phone.repository.getFeedById(feed.id)).toMatchObject({
        endedAt: sleep.startedAt,
        segments: [{ endedAt: sleep.startedAt }],
      });
      expect(isOpen(await phone.repository.listSleeps(baby.id)).map((row) => row.id)).toEqual([sleep.id]);
      expect(phone.status.pending).toBe(0);
    }
  });

  it("agrees when three timers arrive in different orders", async () => {
    const { mom, dad, household, baby } = await createPair(server);
    const first = await start(mom, "2026-12-01T09:00:00.000Z", "sleep");
    const second = await start(dad, "2026-12-01T09:10:00.000Z", "sleep");
    await mom.sync();
    await dad.sync();
    await start(mom, "2026-12-01T09:30:00.000Z", "feed");
    for (const phone of [mom, dad, mom, dad, mom]) await phone.sync();
    expect(await mom.contents(household)).toEqual(await dad.contents(household));
    expect(isOpen(await dad.repository.listFeeds(baby.id))).toHaveLength(1);
    expect(isOpen(await dad.repository.listSleeps(baby.id))).toHaveLength(0);
    expect(await dad.repository.getSleepById(first.id)).toMatchObject({ endedAt: second.startedAt });
  });
});

describe("accounts and households", () => {
  it("takes a signed-out log into the first account", async () => {
    const phone = await createPhone(server);
    await phone.addBaby();
    const diaper = await phone.addDiaper();
    phone.signIn(await server.createUser());
    expect(await phone.sync()).toMatchObject({ phase: "idle", pending: 0 });
    expect(await onServer("diapers", diaper.id)).toBeDefined();
  });

  it("creates no household for an account with nothing to sync", async () => {
    const phone = await createPhone(server);
    const user = await server.createUser();
    phone.signIn(user);
    expect((await phone.sync()).phase).toBe("idle");
    expect(await server.query("select 1 from public.household_members where user_id = $1", [user])).toEqual([]);
  });

  it("uses one household when the answer to creating it was lost", async () => {
    const phone = await createPhone(server);
    await phone.addBaby();
    const user = await server.createUser();
    phone.signIn(user);
    phone.network.after = once("createHousehold", dropConnection);
    expect((await phone.sync()).phase).toBe("error");
    expect(await phone.sync()).toMatchObject({ phase: "idle", pending: 0 });
    expect(await server.query("select 1 from public.household_members where user_id = $1", [user])).toHaveLength(1);
  });

  it("keeps the first account's log apart from a second account on the same phone", async () => {
    const { mom, momId, household } = await createPair(server);
    const unsent = await mom.addDiaper();
    mom.signIn(await server.createUser());
    expect(await mom.sync()).toMatchObject({ phase: "idle", pending: 0 });
    expect(await mom.repository.getBaby()).toBeNull();
    await mom.addBaby("Second");
    expect(await mom.sync()).toMatchObject({ phase: "idle", pending: 0, deferred: 0 });
    expect(await onServer("diapers", unsent.id)).toBeUndefined();

    mom.signIn(momId);
    expect(await mom.sync()).toMatchObject({ phase: "idle", pending: 0 });
    expect(await onServer("diapers", unsent.id)).toMatchObject({ household_id: household, created_by: momId });
  });

  it("keeps unsent edits when switching household and sends them after switching back", async () => {
    const { mom, household } = await createPair(server);
    const other = await createPair(server);
    const unsent = await mom.addDiaper();
    const { code } = await other.mom.engine.createInvite();
    await mom.engine.acceptInviteCode(code);
    expect(await mom.repository.getHouseholdId()).toBe(other.household);
    expect(mom.status.pending).toBe(0);
    expect(await onServer("diapers", unsent.id)).toBeUndefined();
    await mom.engine.activateHousehold(household);
    expect(await onServer("diapers", unsent.id)).toMatchObject({ household_id: household });
  });

  it("invites to the household on screen", async () => {
    const { mom, household } = await createPair(server);
    const other = await createPair(server);
    await mom.engine.acceptInviteCode((await other.mom.engine.createInvite()).code);
    const guest = await createPhone(server);
    guest.signIn(await server.createUser());
    await guest.engine.acceptInviteCode((await mom.engine.createInvite()).code);
    expect(await guest.repository.getHouseholdId()).toBe(other.household);
    expect(household).not.toBe(other.household);
  });

  it("joins only when someone accepts, not because a code is stored", async () => {
    const { mom, household } = await createPair(server);
    const { code } = await mom.engine.createInvite();
    const guest = await createPhone(server);
    const user = await server.createUser();
    await guest.store.setSetting("pendingInviteCode", code);
    guest.signIn(user);
    await guest.sync();
    const joined = () => server.query("select 1 from public.household_members where user_id = $1", [user]);
    expect(await joined()).toEqual([]);
    expect(await guest.store.getSetting("pendingInviteCode")).toBe(code);
    await guest.engine.acceptInviteCode(code);
    expect(await joined()).toHaveLength(1);
    expect(await guest.repository.getHouseholdId()).toBe(household);
    expect(await guest.store.getSetting("pendingInviteCode")).toBe("");
  });

  it("reports a wrong code with the server's message", async () => {
    const { dad } = await createPair(server);
    await expect(dad.engine.acceptInviteCode("WRONGONE")).rejects.toThrow("invite not found");
  });

  it("clears the log from a removed member's screen and stops their uploads", async () => {
    const { mom, dad, dadId } = await createPair(server);
    await mom.engine.removeMember(dadId);
    expect(mom.status.members).toHaveLength(1);
    const { id } = await dad.addDiaper();
    expect((await dad.sync()).phase).toBe("idle");
    expect(await dad.repository.getBaby()).toBeNull();
    expect(await onServer("diapers", id)).toBeUndefined();
  });

  it("uploads before leaving", async () => {
    const { mom, dad } = await createPair(server);
    const { id } = await dad.addDiaper();
    await dad.engine.leaveHousehold();
    expect(await dad.repository.getBaby()).toBeNull();
    expect(await onServer("diapers", id)).toBeDefined();
    await expect(mom.engine.leaveHousehold()).rejects.toThrow(/last member/);
  });
});

describe("status", () => {
  it("counts unsent edits while offline", async () => {
    const { mom, momId } = await createPair(server);
    mom.network.online = false;
    await mom.addDiaper();
    expect(await mom.sync()).toMatchObject({ phase: "offline", pending: 1, userId: momId });
  });

  it("keeps the phone usable and the queue intact when the server lacks the migration", async () => {
    const old = await startServer({ until: "20261227" });
    try {
      const phone = await createPhone(old);
      const baby = await phone.addBaby();
      phone.signIn(await old.createUser());
      expect(await phone.sync()).toMatchObject({
        phase: "error",
        message: "The sync server is missing its latest update",
        pending: 1,
      });
      await phone.addDiaper();
      expect(await phone.repository.listDiapers(baby.id)).toHaveLength(1);
      await old.migrateRest();
      expect(await phone.sync()).toMatchObject({ phase: "idle", pending: 0 });
    } finally {
      await old.close();
    }
  });
});

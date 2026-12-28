import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createPair, dropConnection, type Phone } from "../support/phone";
import { startServer, type TestServer } from "../support/server";

let server: TestServer;
beforeAll(async () => {
  server = await startServer();
});
afterAll(() => server.close());

/** mulberry32: a small seeded generator, so a failing run can be repeated from its seed. */
function createRandom(seed: number) {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
  return {
    chance: (probability: number) => next() < probability,
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)]!,
    upTo: (limit: number) => Math.floor(next() * limit),
  };
}

const STEPS = 120;

describe("two phones on an unreliable network", () => {
  it.each([1, 2, 3, 4, 5, 6])("end with the same log and lose nothing (seed %i)", async (seed) => {
    const random = createRandom(seed);
    const { mom, dad, household, baby } = await createPair(server);
    const created = new Set<string>();
    const deleted = new Set<string>();

    const act = async (phone: Phone) => {
      phone.clock.ms += 1000 * (1 + random.upTo(600));
      const diapers = await phone.repository.listDiapers(baby.id);
      const existing = diapers.length > 0 ? random.pick(diapers) : null;
      switch (random.pick(["add", "add", "edit", "edit", "delete", "sleep", "feed", "stop"])) {
        case "add":
          created.add((await phone.addDiaper()).id);
          break;
        case "edit":
          if (existing) {
            const change = random.pick([{ note: `${random.upTo(1e6)}` }, { kind: random.pick(["pee", "poop", "both"] as const) }]);
            await phone.editDiaper(existing.id, change);
          }
          break;
        case "delete":
          if (existing) {
            deleted.add(existing.id);
            await phone.repository.softDeleteDiaper(existing.id, phone.nowIso());
          }
          break;
        case "sleep":
          created.add((await phone.startSleep()).id);
          break;
        case "feed":
          created.add((await phone.startFeed()).id);
          break;
        case "stop":
          for (const sleep of await phone.repository.listSleeps(baby.id)) {
            if (!sleep.endedAt && sleep.startedAt <= phone.nowIso()) {
              await phone.repository.saveSleep({ ...sleep, endedAt: phone.nowIso() });
            }
          }
      }
    };

    // Lose a request, lose an answer, or let someone act between two requests.
    const disturb = (phone: Phone, other: Phone) => async () => {
      if (random.chance(0.06)) dropConnection();
      if (random.chance(0.08)) await act(phone);
      if (random.chance(0.04)) await act(other);
    };
    mom.network.before = disturb(mom, dad);
    mom.network.after = disturb(mom, dad);
    dad.network.before = disturb(dad, mom);
    dad.network.after = disturb(dad, mom);

    for (let step = 0; step < STEPS; step += 1) {
      const phone = random.pick([mom, dad]);
      await act(phone);
      if (random.chance(0.4)) await phone.sync();
      if (random.chance(0.1)) await Promise.all([mom.sync(), dad.sync()]);
    }

    for (const phone of [mom, dad]) phone.network.before = phone.network.after = undefined;
    // Refused rows wait before their retry; nothing here is refused, so three rounds settle it.
    for (let round = 0; round < 3; round += 1) for (const phone of [mom, dad]) await phone.sync();

    expect([mom.status, dad.status].map(({ phase, pending }) => ({ phase, pending }))).toEqual([
      { phase: "idle", pending: 0 },
      { phase: "idle", pending: 0 },
    ]);
    const log = await mom.contents(household);
    expect(await dad.contents(household)).toEqual(log);

    const rows = [...log.diapers!, ...log.sleeps!, ...log.feeds!];
    expect(new Set(rows.map((row) => row.id))).toEqual(created);
    expect(new Set(rows.filter((row) => row.deleted_at).map((row) => row.id))).toEqual(deleted);
    expect([...log.sleeps!, ...log.feeds!].filter((row) => !row.ended_at && !row.deleted_at).length).toBeLessThanOrEqual(1);

    const stored = await server.query<{ id: string; revision: number }>(
      `select id, revision::int from public.diapers where household_id = $1 order by id`,
      [household],
    );
    expect(log.diapers!.map(({ id, revision }) => ({ id, revision }))).toEqual(stored);
  });
});

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { PushMessage, PushResult } from "../../worker/src/expo.ts";
import type { Job, JobQueue } from "../../worker/src/queue.ts";
import { createWorker } from "../../worker/src/worker.ts";
import { addDiaper, createFamily, join } from "../support/household";
import { startServer, value, type TestServer } from "../support/server";

let server: TestServer;
beforeAll(async () => {
  server = await startServer();
});
afterAll(() => server.close());
beforeEach(() => server.query("delete from public.notification_jobs"));

const register = async (user: string, token = `ExponentPushToken[${randomUUID()}]`, locale = "en") => {
  await server.as(user, (tx) => tx.query("select public.register_push_token($1, 'android', $2)", [token, locale]));
  return token;
};
const jobs = () =>
  server.query<{ recipient_id: string; event_kind: string; event_id: string; state: string; attempts: number }>(
    "select recipient_id, event_kind, event_id, state, attempts from public.notification_jobs order by id",
  );

const claim = (batch = 50) =>
  server.asService(async (tx) => {
    const { rows } = await tx.query<Job>("select * from public.claim_notification_jobs($1, 60)", [batch]);
    return rows;
  });
/** The worker's queue, calling the same functions as its REST client. */
const queue: JobQueue = {
  claim: (batch) => claim(batch),
  complete: async (job) => {
    await server.asService((tx) => tx.query("select public.complete_notification_job($1, $2)", [job.id, job.lease_id]));
  },
  fail: async (job, reason, delivered) => {
    await server.asService((tx) =>
      tx.query("select public.fail_notification_job($1, $2, $3, $4)", [job.id, job.lease_id, reason, delivered]),
    );
  },
  removeToken: async (token) => {
    await server.asService((tx) => tx.query("delete from public.push_tokens where token = $1", [token]));
  },
};
/** Run one worker batch against a fake Expo. Returns the tokens it sent to. */
const work = async (answer: (message: PushMessage) => PushResult = () => ({ status: "ok" })) => {
  const sent: string[] = [];
  const worker = createWorker({
    queue,
    sender: {
      send: async (messages) => {
        sent.push(...messages.map((message) => message.to));
        return messages.map(answer);
      },
      receipts: async () => new Map(),
    },
    log: () => {},
    now: Date.now,
  });
  await worker.sendBatch(50, 60);
  return sent;
};
const pass = (interval: string) =>
  server.query(`update public.notification_jobs set
    next_attempt_at = next_attempt_at - interval '${interval}', lease_until = lease_until - interval '${interval}'`);

describe("queueing", () => {
  it("queues one job for each other member who opted in, and none for the person who logged it", async () => {
    const { owner, caregiver, household, baby } = await createFamily(server);
    const optedOut = await server.createUser();
    await join(server, household, owner, optedOut);
    await register(owner);
    await register(caregiver);
    await register(caregiver);
    const id = await addDiaper(server, owner, household, baby);
    expect(await jobs()).toMatchObject([{ recipient_id: caregiver, event_kind: "diaper", event_id: id }]);
  });

  it("covers feeds, sleeps, and tummy time, and ignores edits", async () => {
    const { owner, caregiver, household, baby } = await createFamily(server);
    await register(caregiver);
    const id = randomUUID();
    const shared = [id, household, baby, owner];
    await server.as(owner, async (tx) => {
      await tx.query(
        `insert into public.feeds (id, household_id, baby_id, kind, started_at, created_by) values ($1, $2, $3, 'breast', now(), $4)`,
        shared,
      );
      await tx.query("insert into public.sleeps (id, household_id, baby_id, started_at, created_by) values ($1, $2, $3, now(), $4)", shared);
      await tx.query("insert into public.tummy_times (id, household_id, baby_id, started_at, created_by) values ($1, $2, $3, now(), $4)", shared);
    });
    await server.as(owner, (tx) => tx.query("update public.feeds set ended_at = now() where id = $1", [id]));
    expect((await jobs()).map((job) => job.event_kind)).toEqual(["feed", "sleep", "tummy"]);
  });

  it("ignores past entries and rows uploaded long after they happened", async () => {
    const { owner, caregiver, household, baby } = await createFamily(server);
    await register(caregiver);
    await addDiaper(server, owner, household, baby, new Date(Date.now() - 20 * 60_000).toISOString());
    expect(await jobs()).toEqual([]);
  });

  it("queues nothing when the event itself is not saved", async () => {
    const { owner, caregiver, household, baby } = await createFamily(server);
    await register(caregiver);
    await expect(
      server.as(owner, async (tx) => {
        await tx.query(
          "insert into public.diapers (id, household_id, baby_id, kind, at, created_by) values ($1, $2, $3, 'pee', now(), $4)",
          [randomUUID(), household, baby, owner],
        );
        throw new Error("request failed");
      }),
    ).rejects.toThrow("request failed");
    expect(await jobs()).toEqual([]);
  });
});

describe("delivery", () => {
  const event = async () => {
    const { owner, caregiver, household, baby } = await createFamily(server);
    const token = await register(caregiver);
    await addDiaper(server, owner, household, baby);
    return { owner, caregiver, household, token };
  };

  it("sends once", async () => {
    const { token } = await event();
    expect(await work()).toEqual([token]);
    expect(await work()).toEqual([]);
    expect(await jobs()).toMatchObject([{ state: "sent", attempts: 1 }]);
  });

  it("waits longer after each failure and gives up after eight", async () => {
    await event();
    const fail = () => work(() => ({ status: "error", error: "MessageRateExceeded" }));
    expect(await fail()).toHaveLength(1);
    expect(await fail()).toHaveLength(0);
    await pass("31 seconds");
    expect(await fail()).toHaveLength(1);
    await pass("31 seconds");
    expect(await fail()).toHaveLength(0);
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await pass("16 minutes");
      await fail();
    }
    expect(await jobs()).toMatchObject([{ state: "dead", attempts: 8 }]);
  });

  it("retries only the devices that did not get it", async () => {
    const { caregiver, token } = await event();
    const second = await register(caregiver);
    await work(({ to }) => (to === second ? { status: "error", error: "x" } : { status: "ok" }));
    await pass("1 minute");
    expect(await work()).toEqual([second]);
    expect(token).not.toBe(second);
  });

  it("gives an abandoned job to another worker and ignores the first one's late answer", async () => {
    await event();
    const [first] = await claim();
    expect(await claim()).toEqual([]);
    await pass("61 seconds");
    const [second] = await claim();
    expect(second).toMatchObject({ id: first!.id, attempts: 2 });
    await queue.complete(first!);
    expect(await jobs()).toMatchObject([{ state: "leased" }]);
    await queue.complete(second!);
    expect(await jobs()).toMatchObject([{ state: "sent" }]);
  });

  it("removes a token Expo no longer knows", async () => {
    const { token } = await event();
    await work(() => ({ status: "error", error: "DeviceNotRegistered" }));
    expect(await server.query("select 1 from public.push_tokens where token = $1", [token])).toEqual([]);
    expect(await jobs()).toMatchObject([{ state: "sent" }]);
  });

  it("sends nothing to someone who opted out or was removed after the event", async () => {
    const optedOut = await event();
    await server.as(optedOut.caregiver, (tx) => tx.query("delete from public.push_tokens"));
    const removed = await event();
    await server.as(removed.owner, (tx) =>
      tx.query("select public.remove_member($1, $2)", [removed.household, removed.caregiver]),
    );
    expect(await work()).toEqual([]);
  });

  it("drops a job that has waited over an hour", async () => {
    await event();
    await server.query("update public.notification_jobs set created_at = created_at - interval '61 minutes'");
    expect(await work()).toEqual([]);
    expect(await jobs()).toMatchObject([{ state: "dead" }]);
  });
});

describe("access", () => {
  it("shows people their own tokens only, and moves a token to the account that registers it", async () => {
    const [first, second] = [await server.createUser(), await server.createUser()];
    const token = await register(first);
    const visible = (user: string) =>
      server.as(user, (tx) => value<number>(tx, "select count(*)::int from public.push_tokens"));
    expect([await visible(first), await visible(second)]).toEqual([1, 0]);
    await register(second, token);
    expect([await visible(first), await visible(second)]).toEqual([0, 1]);
  });

  it("keeps jobs and their functions away from signed-in users", async () => {
    const user = await server.createUser();
    const job = randomUUID();
    for (const sql of [
      "select * from public.notification_jobs",
      "select * from public.claim_notification_jobs(1, 60)",
      `select public.complete_notification_job(1, '${job}')`,
      `select public.fail_notification_job(1, '${job}', 'x', '{}')`,
    ]) {
      await expect(server.as(user, (tx) => tx.query(sql))).rejects.toThrow(/permission denied/);
    }
  });
});

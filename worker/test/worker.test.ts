import assert from "node:assert/strict";
import { test } from "node:test";

import { readConfig } from "../src/config.ts";
import type { PushMessage, PushResult, PushSender } from "../src/expo.ts";
import type { Log } from "../src/log.ts";
import type { Device, Job, JobQueue } from "../src/queue.ts";
import { run } from "../src/run.ts";
import { createWorker } from "../src/worker.ts";

const device = (token: string, locale = "en"): Device => ({ token, locale });
const job = (id: number, devices: Device[], change: Partial<Job> = {}): Job => ({
  id,
  lease_id: `lease-${id}`,
  event_kind: "feed",
  attempts: 1,
  devices,
  ...change,
});

function setup(jobs: Job[], answer: (message: PushMessage) => PushResult = () => ({ status: "ok" })) {
  const calls: string[] = [];
  const sent: PushMessage[] = [];
  const lines: string[] = [];
  const clock = { ms: 0 };
  const receipts = new Map<string, PushResult>();
  const queue: JobQueue = {
    claim: async (batchSize) => jobs.splice(0, batchSize),
    complete: async ({ id }) => void calls.push(`complete ${id}`),
    fail: async ({ id }, reason, delivered) => void calls.push(`fail ${id} ${reason} [${delivered.join()}]`),
    removeToken: async (token) => void calls.push(`remove ${token}`),
  };
  const sender: PushSender = {
    send: async (messages) => {
      sent.push(...messages);
      return messages.map(answer);
    },
    receipts: async () => receipts,
  };
  const log: Log = (level, event, fields) => void lines.push(JSON.stringify({ level, event, ...fields }));
  return { calls, sent, lines, clock, receipts, queue, sender, log, worker: createWorker({ queue, sender, log, now: () => clock.ms }) };
}

test("sends to every device in its language and completes the job", async () => {
  const { worker, sent, calls } = setup([job(1, [device("a"), device("b", "ko")])]);
  assert.equal(await worker.sendBatch(50, 60), 1);
  assert.deepEqual(sent.map(({ to, body }) => [to, body]), [
    ["a", "A feed was logged."],
    ["b", "수유가 기록되었어요."],
  ]);
  assert.deepEqual(calls, ["complete 1"]);
});

test("completes a job whose recipient turned notifications off since", async () => {
  const { worker, sent, calls } = setup([job(1, [])]);
  await worker.sendBatch(50, 60);
  assert.deepEqual(sent, []);
  assert.deepEqual(calls, ["complete 1"]);
});

test("removes a dead token without retrying the job", async () => {
  const { worker, calls } = setup([job(1, [device("dead"), device("live")])], ({ to }) =>
    to === "dead" ? { status: "error", error: "DeviceNotRegistered" } : { status: "ok" },
  );
  await worker.sendBatch(50, 60);
  assert.deepEqual(calls, ["remove dead", "complete 1"]);
});

test("retries a partial failure and records who already got it", async () => {
  const { worker, calls } = setup([job(1, [device("a"), device("b")]), job(2, [device("c")])], ({ to }) =>
    to === "b" ? { status: "error", error: "MessageRateExceeded" } : { status: "ok" },
  );
  await worker.sendBatch(50, 60);
  assert.deepEqual(calls, ["fail 1 MessageRateExceeded [a]", "complete 2"]);
});

test("retries every job when Expo refuses the request, chunk by chunk", async () => {
  const devices = Array.from({ length: 60 }, (_, index) => device(`t${index}`));
  const { worker, sender, calls } = setup([job(1, devices), job(2, devices.slice(0, 40)), job(3, [device("last")])]);
  let requests = 0;
  sender.send = async (messages) => {
    requests += 1;
    if (requests === 1) throw new Error("Expo answered 429");
    return messages.map(() => ({ status: "ok" }));
  };
  await worker.sendBatch(50, 60);
  assert.equal(requests, 2);
  assert.deepEqual(calls, ["fail 1 Expo answered 429 []", "fail 2 Expo answered 429 []", "complete 3"]);
});

test("settles the other jobs when one cannot be recorded", async () => {
  const { worker, queue, calls } = setup([job(1, [device("a")]), job(2, [device("b")])]);
  const complete = queue.complete;
  queue.complete = async (finished) => {
    if (finished.id === 1) throw new Error("Supabase answered 503");
    await complete(finished);
  };
  await worker.sendBatch(50, 60);
  assert.deepEqual(calls, ["complete 2"]);
});

test("removes a token that a later receipt reports dead", async () => {
  const { worker, calls, clock, receipts } = setup([job(1, [device("a")])], () => ({ status: "ok", receiptId: "r1" }));
  await worker.sendBatch(50, 60);
  receipts.set("r1", { status: "error", error: "DeviceNotRegistered" });
  await worker.checkReceipts();
  assert.deepEqual(calls, ["complete 1"]);
  clock.ms += 15 * 60_000;
  await worker.checkReceipts();
  await worker.checkReceipts();
  assert.deepEqual(calls, ["complete 1", "remove a"]);
});

test("logs neither tokens nor message text", async () => {
  const { worker, lines } = setup([job(1, [device("secret-a"), device("secret-b")])], ({ to }) =>
    to === "secret-a" ? { status: "error", error: "DeviceNotRegistered" } : { status: "ok" },
  );
  await worker.sendBatch(50, 60);
  assert.ok(lines.length > 0);
  assert.doesNotMatch(lines.join("\n"), /secret|logged\./);
});

test("finishes the batch in progress before stopping", async () => {
  const { worker, sender, calls, log } = setup([job(1, [device("a")]), job(2, [device("b")])]);
  const stop = new AbortController();
  sender.send = async (messages) => {
    stop.abort();
    return messages.map(() => ({ status: "ok" }));
  };
  await run(worker, { batchSize: 1, leaseSeconds: 60, pollMs: 1 }, log, stop.signal);
  assert.deepEqual(calls, ["complete 1"]);
});

test("keeps polling after an error", async () => {
  const { worker, queue, calls, log } = setup([job(1, [device("a")])]);
  const stop = new AbortController();
  const claim = queue.claim;
  let polls = 0;
  queue.claim = async (...args) => {
    polls += 1;
    if (polls === 1) throw new Error("Supabase answered 500");
    if (polls === 3) stop.abort();
    return claim(...args);
  };
  await run(worker, { batchSize: 1, leaseSeconds: 60, pollMs: 1 }, log, stop.signal);
  assert.deepEqual(calls, ["complete 1"]);
});

test("names every configuration problem at once", () => {
  assert.throws(() => readConfig({ BATCH_SIZE: "0" }), {
    message:
      "SUPABASE_URL is required; SUPABASE_SERVICE_ROLE_KEY is required; BATCH_SIZE must be a whole number from 1 to 100",
  });
  const config = readConfig({ SUPABASE_URL: "https://x.supabase.co/", SUPABASE_SERVICE_ROLE_KEY: "k" });
  assert.deepEqual([config.supabaseUrl, config.pollMs, config.batchSize], ["https://x.supabase.co", 5000, 50]);
});

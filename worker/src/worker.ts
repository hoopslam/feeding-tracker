import { DEVICE_NOT_REGISTERED, MAX_MESSAGES, type PushResult, type PushSender } from "./expo.ts";
import { reasonOf, type Log } from "./log.ts";
import { messageFor } from "./messages.ts";
import type { Device, Job, JobQueue } from "./queue.ts";

export type WorkerDeps = { queue: JobQueue; sender: PushSender; log: Log; now: () => number };

/** Expo suggests waiting this long before asking whether a phone's push service took the message. */
const RECEIPT_DELAY_MS = 15 * 60_000;
const MAX_WAITING_RECEIPTS = 10_000;
const MAX_RECEIPT_IDS = 1000;

export type Worker = ReturnType<typeof createWorker>;

export function createWorker({ queue, sender, log, now }: WorkerDeps) {
  /**
   * Receipts are only used to drop dead tokens, so they live in memory. After a restart a dead
   * token is found by the next message sent to it.
   */
  let waiting: { id: string; token: string; dueAt: number }[] = [];

  /** Send one batch of jobs. Returns how many were claimed; a full batch means more may be ready. */
  async function sendBatch(batchSize: number, leaseSeconds: number): Promise<number> {
    const jobs = await queue.claim(batchSize, leaseSeconds);
    if (jobs.length === 0) return 0;

    const outbound = jobs.flatMap((job) => job.devices.map((device) => ({ job, device })));
    const results = new Map<Job, { device: Device; result: PushResult }[]>(jobs.map((job) => [job, []]));
    for (let start = 0; start < outbound.length; start += MAX_MESSAGES) {
      const chunk = outbound.slice(start, start + MAX_MESSAGES);
      const answers = await sendChunk(chunk.map(({ job, device }) => messageFor(job, device)));
      chunk.forEach(({ job, device }, index) => results.get(job)!.push({ device, result: answers[index]! }));
    }

    for (const [job, outcome] of results) {
      try {
        await settle(job, outcome);
      } catch (error) {
        // The lease expires and the job is sent again. See "Delivery" in the README.
        log("error", "settle_failed", { job: job.id, reason: reasonOf(error) });
      }
    }
    return jobs.length;
  }

  /** A failed request fails its messages, not the batch: a 429 or 5xx is retried per job. */
  async function sendChunk(messages: Parameters<PushSender["send"]>[0]): Promise<PushResult[]> {
    try {
      return await sender.send(messages);
    } catch (error) {
      const reason = reasonOf(error);
      log("warn", "send_failed", { messages: messages.length, reason });
      return messages.map(() => ({ status: "error", error: reason }));
    }
  }

  async function settle(job: Job, outcome: { device: Device; result: PushResult }[]): Promise<void> {
    const delivered: string[] = [];
    let failure: string | null = null;
    for (const { device, result } of outcome) {
      if (result.status === "ok") {
        delivered.push(device.token);
        if (result.receiptId && waiting.length < MAX_WAITING_RECEIPTS) {
          waiting.push({ id: result.receiptId, token: device.token, dueAt: now() + RECEIPT_DELAY_MS });
        }
      } else if (result.error === DEVICE_NOT_REGISTERED) {
        await queue.removeToken(device.token);
        log("info", "token_removed", { job: job.id });
      } else {
        failure = result.error;
      }
    }
    if (failure === null) {
      await queue.complete(job);
      log("info", "job_sent", { job: job.id, devices: delivered.length, attempt: job.attempts });
    } else {
      await queue.fail(job, failure, delivered);
      log("warn", "job_failed", { job: job.id, reason: failure, attempt: job.attempts });
    }
  }

  async function checkReceipts(): Promise<void> {
    const due = waiting.filter((receipt) => receipt.dueAt <= now()).slice(0, MAX_RECEIPT_IDS);
    if (due.length === 0) return;
    const receipts = await sender.receipts(due.map((receipt) => receipt.id));
    // Asked once. A receipt that is still missing is not worth keeping.
    waiting = waiting.filter((receipt) => !due.includes(receipt));
    for (const { id, token } of due) {
      const receipt = receipts.get(id);
      if (receipt?.status !== "error") continue;
      log("warn", "receipt_error", { reason: receipt.error });
      if (receipt.error === DEVICE_NOT_REGISTERED) await queue.removeToken(token);
    }
  }

  return { sendBatch, checkReceipts };
}

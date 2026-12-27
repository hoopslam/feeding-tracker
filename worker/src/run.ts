import { setTimeout as sleep } from "node:timers/promises";

import { reasonOf, type Log } from "./log.ts";
import type { Worker } from "./worker.ts";

const MAX_BACKOFF_MS = 60_000;

/**
 * Poll until the signal aborts. A batch that has started always finishes, so a normal
 * shutdown never leaves a message sent but not recorded.
 */
export async function run(
  worker: Worker,
  options: { batchSize: number; leaseSeconds: number; pollMs: number },
  log: Log,
  signal: AbortSignal,
): Promise<void> {
  let failures = 0;
  while (!signal.aborted) {
    let waitMs = options.pollMs;
    try {
      const claimed = await worker.sendBatch(options.batchSize, options.leaseSeconds);
      if (claimed === options.batchSize) waitMs = 0;
      await worker.checkReceipts();
      failures = 0;
    } catch (error) {
      failures += 1;
      waitMs = Math.min(options.pollMs * 2 ** failures, MAX_BACKOFF_MS);
      log("error", "poll_failed", { reason: reasonOf(error), failures });
    }
    // Rejects only when the signal aborts, which ends the loop.
    await sleep(waitMs, undefined, { signal }).catch(() => undefined);
  }
}

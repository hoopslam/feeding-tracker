import { readConfig } from "./config.ts";
import { createExpoSender } from "./expo.ts";
import { log, reasonOf } from "./log.ts";
import { createSupabaseQueue } from "./queue.ts";
import { run } from "./run.ts";
import { createWorker } from "./worker.ts";

try {
  const config = readConfig(process.env);
  const stop = new AbortController();
  for (const signal of ["SIGTERM", "SIGINT"] as const) {
    process.once(signal, () => {
      log("info", "stopping", { signal });
      stop.abort();
    });
  }
  const worker = createWorker({
    queue: createSupabaseQueue(config.supabaseUrl, config.serviceRoleKey),
    sender: createExpoSender(config.expoAccessToken),
    log,
    now: Date.now,
  });
  log("info", "started", { pollMs: config.pollMs, batchSize: config.batchSize });
  await run(worker, config, log, stop.signal);
  log("info", "stopped");
} catch (error) {
  log("error", "fatal", { reason: reasonOf(error) });
  process.exitCode = 1;
}

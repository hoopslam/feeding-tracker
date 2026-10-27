import { describe, expect, it } from "vitest";

import { createCoalescedQueue } from "@/sync/queue";

describe("sync queue", () => {
  it("runs one cycle at a time and collapses a burst into one follow-up", async () => {
    const queue = createCoalescedQueue();
    let active = 0;
    let maxActive = 0;
    let runs = 0;
    const job = () =>
      new Promise<void>((resolve) => {
        runs += 1;
        active += 1;
        maxActive = Math.max(maxActive, active);
        setTimeout(() => {
          active -= 1;
          resolve();
        }, 5);
      });
    await Promise.all([queue(job), queue(job), queue(job), queue(job)]);
    expect(maxActive).toBe(1);
    expect(runs).toBe(2);
  });
});
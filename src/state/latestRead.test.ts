import { expect, it } from "vitest";

import { createLatestRead } from "@/state/latestRead";

/** Reads that finish only when the test says so. */
function manualReads() {
  const finish: ((value: string) => void)[] = [];
  const applied: string[] = [];
  const reads = createLatestRead(
    () => new Promise<string>((resolve) => finish.push(resolve)),
    (value) => applied.push(value),
  );
  return { ...reads, finish, applied };
}

it("ignores an older read that finishes after a newer one", async () => {
  const { load, finish, applied } = manualReads();
  const older = load();
  const newer = load();
  finish[1]?.("new");
  finish[0]?.("old");
  await Promise.all([older, newer]);
  expect(applied).toEqual(["new"]);
});

it("reads again when a write lands during a read, and not otherwise", async () => {
  const { load, wrote, finish, applied } = manualReads();
  await wrote();
  expect(finish).toHaveLength(0);
  const stale = load();
  const fresh = wrote();
  finish[0]?.("before the write");
  finish[1]?.("after the write");
  await Promise.all([stale, fresh]);
  expect(applied).toEqual(["after the write"]);
});

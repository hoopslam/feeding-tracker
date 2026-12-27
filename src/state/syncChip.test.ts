import { expect, it } from "vitest";

import { syncChipState } from "@/state/syncChip";

const synced = { phase: "idle", lastSyncedAt: "2026-11-10T00:00:00.000Z", pending: 0, deferred: 0 } as const;

it.each([
  ["never signed in", { ...synced, phase: "signed-out", lastSyncedAt: null }, "local"],
  ["a lost session", { ...synced, phase: "signed-out" }, "attention"],
  ["a sync error", { ...synced, phase: "error" }, "attention"],
  ["a row the server refused", { ...synced, deferred: 1 }, "attention"],
  ["unsent rows", { ...synced, pending: 3 }, "waiting"],
  ["no connection", { ...synced, phase: "offline" }, "waiting"],
  ["the first sync", { ...synced, phase: "syncing", lastSyncedAt: null }, "waiting"],
  ["everything sent", synced, "synced"],
  ["a routine check with nothing to send", { ...synced, phase: "syncing" }, "synced"],
] as const)("%s", (_name, account, kind) => {
  expect(syncChipState(account).kind).toBe(kind);
});

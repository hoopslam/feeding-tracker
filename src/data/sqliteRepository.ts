import * as SQLite from "expo-sqlite";

import { createRepository } from "@/data/createRepository";
import type { Database } from "@/data/database";
import { createId } from "@/data/id";
import { LocalStore } from "@/data/localStore";
import type { Repository } from "@/data/repository";
import { migrate } from "@/data/schema";

type OpenedDatabase = { repository: Repository; store: LocalStore };

let opening: Promise<OpenedDatabase> | null = null;

function openDatabase(): Promise<OpenedDatabase> {
  opening ??= open().catch((error: unknown) => {
    opening = null;
    throw error;
  });
  return opening;
}

async function open(): Promise<OpenedDatabase> {
  const db: Database = await SQLite.openDatabaseAsync("feeding-tracker.db");
  try {
    await db.execAsync("pragma journal_mode = wal");
  } catch {
    // The web WASM build may not support WAL. The default journal still persists.
  }
  await migrate(db);
  const store = new LocalStore(db, createId);
  return { repository: createRepository(db, store), store };
}

export async function getRepository(): Promise<Repository> {
  return (await openDatabase()).repository;
}

/** The same database, for the sync engine. */
export async function getLocalStore(): Promise<LocalStore> {
  return (await openDatabase()).store;
}

import { DatabaseSync, type SQLInputValue } from "node:sqlite";

import type { Database } from "@/data/database";

const nextTurn = () => new Promise<void>((resolve) => setImmediate(resolve));

/**
 * The subset of expo-sqlite's async API the app uses, on node:sqlite.
 *
 * Every call yields to the event loop first, as the native module does, so two
 * overlapping operations interleave here the way they do on a phone. Like
 * expo's `withTransactionAsync`, a transaction is not exclusive: other calls on
 * the same connection land inside it.
 */
export function openNodeDatabase(sqlite = new DatabaseSync(":memory:")): Database {
  const all = async (sql: string, params: readonly unknown[]) => {
    await nextTurn();
    return sqlite.prepare(sql).all(...(params as SQLInputValue[])).map((row) => ({ ...row }));
  };
  return {
    async execAsync(sql) {
      await nextTurn();
      sqlite.exec(sql);
    },
    async runAsync(sql, ...params) {
      await nextTurn();
      return sqlite.prepare(sql).run(...(params as SQLInputValue[]));
    },
    async getAllAsync<T>(sql: string, ...params: unknown[]) {
      return (await all(sql, params)) as T[];
    },
    async getFirstAsync<T>(sql: string, ...params: unknown[]) {
      return ((await all(sql, params))[0] as T | undefined) ?? null;
    },
    async withTransactionAsync(task) {
      await nextTurn();
      sqlite.exec("begin");
      try {
        await task();
        sqlite.exec("commit");
      } catch (error) {
        sqlite.exec("rollback");
        throw error;
      }
    },
  };
}

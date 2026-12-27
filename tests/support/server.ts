import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { PGlite, type Transaction } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const MIGRATIONS = fileURLToPath(new URL("../../supabase/migrations/", import.meta.url));

/**
 * What a Supabase project provides before the first migration runs: the auth schema, the
 * three API roles, and default privileges that grant everything to them. The grants matter;
 * without them a migration that forgets a revoke would still look safe here.
 */
const SUPABASE_SHIM = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  create publication supabase_realtime;
`;

export function migrationFiles(): string[] {
  return readdirSync(MIGRATIONS)
    .filter((name) => name.endsWith(".sql"))
    .sort();
}

export type TestServer = Awaited<ReturnType<typeof startServer>>;

/**
 * Real Postgres (compiled to WASM) with every migration file applied in order.
 *
 * PGlite has a single connection, so requests run one after another. These tests cover
 * ordering, policies and lost responses. They cannot show two transactions waiting on the
 * same row lock or SKIP LOCKED passing over a locked row; that rests on Postgres itself.
 */
export async function startServer(options: { until?: string } = {}) {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  await db.exec(SUPABASE_SHIM);
  const files = migrationFiles();
  const migrate = async (names: string[]) => {
    for (const name of names) await db.exec(readFileSync(`${MIGRATIONS}${name}`, "utf8"));
  };
  await migrate(files.filter((name) => !options.until || name < options.until));

  const inRole = <T>(role: string, userId: string | null, work: (tx: Transaction) => Promise<T>): Promise<T> =>
    db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true), set_config('response.status', '', true)", [
        userId ?? "",
      ]);
      await tx.exec(`set local role ${role}`);
      return work(tx);
    }) as Promise<T>;

  return {
    db,
    /** Apply the migrations that `until` held back. */
    migrateRest: () => migrate(files.filter((name) => options.until && name >= options.until)),
    async createUser(email = "someone@example.com"): Promise<string> {
      const { rows } = await db.query<{ id: string }>("insert into auth.users (email) values ($1) returning id", [email]);
      return rows[0]!.id;
    },
    /** One request as a signed-in user, in its own transaction, as PostgREST runs it. */
    as: <T>(userId: string, work: (tx: Transaction) => Promise<T>) => inRole("authenticated", userId, work),
    asAnon: <T>(work: (tx: Transaction) => Promise<T>) => inRole("anon", null, work),
    asService: <T>(work: (tx: Transaction) => Promise<T>) => inRole("service_role", null, work),
    /** Without a role: for arranging and inspecting, not for testing access. */
    async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      return (await db.query<T>(sql, params)).rows;
    },
    close: () => db.close(),
  };
}

export const row = async <T>(tx: Transaction, sql: string, params: unknown[] = []): Promise<T> =>
  (await tx.query<T>(sql, params)).rows[0]!;

/** The value of a single-column, single-row query, such as an RPC call. */
export async function value<T>(tx: Transaction, sql: string, params: unknown[] = []): Promise<T> {
  return Object.values((await tx.query<Record<string, T>>(sql, params)).rows[0]!)[0]!;
}

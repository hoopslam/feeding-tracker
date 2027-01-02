import type { Database } from "@/data/database";

/** Each entry moves the database from version `index` to `index + 1`. Only ever append. */
const MIGRATIONS: readonly ((db: Database) => Promise<void>)[] = [createBaseline, trackSyncState, addTummyTimes];

/**
 * Bring the phone's database up to date.
 * Each step and its version number commit together, so an interrupted upgrade resumes.
 */
export async function migrate(db: Database): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>("pragma user_version");
  for (let version = row?.user_version ?? 0; version < MIGRATIONS.length; version += 1) {
    await db.withTransactionAsync(async () => {
      await MIGRATIONS[version]!(db);
      await db.execAsync(`pragma user_version = ${version + 1}`);
    });
  }
}

/**
 * Version 1: the tables as of 1.3.38, the last build that did not record a version.
 * It reports 0 like a new install, so every statement here also has to accept
 * a database that already has some or all of them.
 */
async function createBaseline(db: Database): Promise<void> {
  await db.execAsync(`
    create table if not exists settings (key text primary key not null, value text not null);

    create table if not exists babies (
      id text primary key not null, household_id text not null, name text not null, sex text not null,
      birth_date text not null, birth_time text, birth_weight_g integer not null,
      created_by text, created_at text not null, updated_at text not null, deleted_at text
    );
    create table if not exists feeds (
      id text primary key not null, household_id text not null, baby_id text not null, kind text not null,
      started_at text not null, ended_at text, segments_json text not null,
      bottle_ml integer, bottle_contents text, note text,
      created_by text, created_at text not null, updated_at text not null, deleted_at text
    );
    create table if not exists weights (
      id text primary key not null, household_id text not null, baby_id text not null,
      measured_on text not null, weight_g integer not null, note text,
      created_by text, created_at text not null, updated_at text not null, deleted_at text
    );
    create table if not exists heights (
      id text primary key not null, household_id text not null, baby_id text not null,
      measured_on text not null, height_cm real not null, note text,
      created_by text, created_at text not null, updated_at text not null, deleted_at text
    );
    create table if not exists diapers (
      id text primary key not null, household_id text not null, baby_id text not null,
      kind text not null, at text not null, poop_color text, note text,
      created_by text, created_at text not null, updated_at text not null, deleted_at text
    );
    create table if not exists sleeps (
      id text primary key not null, household_id text not null, baby_id text not null,
      started_at text not null, ended_at text, note text,
      created_by text, created_at text not null, updated_at text not null, deleted_at text
    );
    create table if not exists outbox (
      entity text not null, entity_id text not null,
      attempts integer not null default 0, next_attempt_at text,
      primary key (entity, entity_id)
    );
  `);
  // Columns that early builds created without.
  await addColumn(db, "outbox", "attempts", "integer not null default 0");
  await addColumn(db, "outbox", "next_attempt_at", "text");
  for (const table of ["babies", "feeds", "weights", "heights"]) await addColumn(db, table, "created_by", "text");
  await dropWeightSource(db);
  await db.execAsync(`
    create index if not exists feeds_baby_started on feeds (baby_id, started_at);
    create index if not exists diapers_baby_at on diapers (baby_id, at);
    create index if not exists sleeps_baby_started on sleeps (baby_id, started_at);
    create index if not exists weights_baby_day on weights (baby_id, measured_on);
    create index if not exists heights_baby_day on heights (baby_id, measured_on);
  `);
}

/**
 * Version 2: what three-way sync needs. Rows remember the server revision they match, and a
 * queued row remembers its household and the synced copy it was edited from. Rows already
 * queued keep their place and get their household from the row itself.
 */
async function trackSyncState(db: Database): Promise<void> {
  await addColumn(db, "outbox", "household_id", "text");
  await addColumn(db, "outbox", "version", "integer not null default 1");
  await addColumn(db, "outbox", "base_json", "text");
  await addColumn(db, "outbox", "base_revision", "integer");
  // Written out, because this step must not change when a new kind of entry is added.
  const tables = { baby: "babies", feed: "feeds", weight: "weights", height: "heights", diaper: "diapers", sleep: "sleeps" };
  for (const [entity, table] of Object.entries(tables)) {
    await addColumn(db, table, "revision", "integer");
    await db.runAsync(
      `update outbox set household_id = (select household_id from ${table} where id = outbox.entity_id) where entity = ?`,
      entity,
    );
  }
}

/**
 * Version 3: tummy time. An older build moves its sync cursor past a partner's tummy times
 * without storing them, so the cursor goes back to the start and the next pull reads the whole
 * household once more. Rows this phone already has are skipped. The key itself stays, because
 * it marks a household that an account has synced.
 */
async function addTummyTimes(db: Database): Promise<void> {
  await db.execAsync(`
    create table tummy_times (
      id text primary key not null, household_id text not null, baby_id text not null,
      started_at text not null, ended_at text, note text,
      created_by text, created_at text not null, updated_at text not null, deleted_at text, revision integer
    );
    create index tummy_times_baby_started on tummy_times (baby_id, started_at);
    update settings set value = '0' where key like 'syncRevision:%';
  `);
}

async function addColumn(db: Database, table: string, column: string, definition: string): Promise<void> {
  if (await hasColumn(db, table, column)) return;
  await db.execAsync(`alter table ${table} add column ${column} ${definition}`);
}

async function hasColumn(db: Database, table: string, column: string): Promise<boolean> {
  const columns = await db.getAllAsync<{ name: string }>(`pragma table_info(${table})`);
  return columns.some((item) => item.name === column);
}

/** Early builds stored home vs clinic on each weigh-in in a required column. SQLite on older phones cannot drop one. */
async function dropWeightSource(db: Database): Promise<void> {
  if (!(await hasColumn(db, "weights", "source"))) return;
  const columns =
    "id, household_id, baby_id, measured_on, weight_g, note, created_by, created_at, updated_at, deleted_at";
  await db.execAsync(`
    create table weights_next (
      id text primary key not null, household_id text not null, baby_id text not null,
      measured_on text not null, weight_g integer not null, note text,
      created_by text, created_at text not null, updated_at text not null, deleted_at text
    );
    insert into weights_next (${columns}) select ${columns} from weights;
    drop table weights;
    alter table weights_next rename to weights;
  `);
}

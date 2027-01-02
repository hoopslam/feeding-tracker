import type { SqlValue } from "@/data/database";
import type { Baby, Diaper, Feed, HeightEntry, Segment, Sleep, TummyTime, WeightEntry } from "@/domain/types";

/** Every synced record. The mapped types below fail to compile until a new one is described everywhere. */
export type EntityRows = {
  baby: Baby;
  feed: Feed;
  weight: WeightEntry;
  height: HeightEntry;
  diaper: Diaper;
  sleep: Sleep;
  tummy: TummyTime;
};

export type SyncEntity = keyof EntityRows;

/** Columns every entity has. They are mapped once, in `toLocal` and friends. */
type SharedField = "id" | "householdId" | "babyId" | "createdBy" | "createdAt" | "updatedAt" | "deletedAt";
type ContentField<Row> = Exclude<keyof Row, SharedField>;

type Codec = {
  /** Column in SQLite. */
  local: string;
  /** Column in Postgres. */
  remote: string;
  toLocal: (value: unknown) => SqlValue;
  fromLocal: (value: unknown) => unknown;
  fromRemote: (value: unknown) => unknown;
};

type Descriptor<Row> = {
  /** The same name in SQLite and Postgres. */
  table: string;
  hasBaby: boolean;
  fields: { [Field in ContentField<Row>]: Codec };
  /** Drop values that do not apply to this row's kind, as the server's check constraints require. */
  normalize?: (row: Row) => Row;
  /** Fields that only make sense together, so a merge takes them from one side. Unlisted fields merge alone. */
  mergeTogether?: (local: Row, remote: Row) => ContentField<Row>[];
  isValid?: (row: Row) => boolean;
};

const plain = (column: string): Codec => ({
  local: column,
  remote: column,
  toLocal: (value) => value as SqlValue,
  fromLocal: (value) => value,
  fromRemote: (value) => value ?? null,
});

/** Calendar date `YYYY-MM-DD`. */
const date = (local: string, remote = local): Codec => ({
  ...plain(local),
  remote,
  fromRemote: (value) => String(value).slice(0, 10),
});

const instant = (column: string): Codec => ({ ...plain(column), fromRemote: isoOrNull });

/** Postgres returns `08:30:00`; the app keeps `08:30`. */
const clock = (column: string): Codec => ({
  ...plain(column),
  fromRemote: (value) => (typeof value === "string" ? value.slice(0, 5) : null),
});

const segments: Codec = {
  local: "segments_json",
  remote: "segments",
  toLocal: (value) => JSON.stringify(readSegments(value)),
  fromLocal: readSegments,
  fromRemote: readSegments,
};

export const ENTITIES: { [Entity in SyncEntity]: Descriptor<EntityRows[Entity]> } = {
  baby: {
    table: "babies",
    hasBaby: false,
    fields: {
      name: plain("name"),
      sex: plain("sex"),
      birthDate: date("birth_date"),
      birthTime: clock("birth_time"),
      birthWeightG: plain("birth_weight_g"),
    },
  },
  feed: {
    table: "feeds",
    hasBaby: true,
    fields: {
      kind: plain("kind"),
      startedAt: instant("started_at"),
      endedAt: instant("ended_at"),
      segments,
      bottleMl: plain("bottle_ml"),
      bottleContents: plain("bottle_contents"),
      note: plain("note"),
    },
    normalize: (row) => (row.kind === "breast" ? { ...row, bottleMl: null, bottleContents: null } : row),
    // A breastfeed's start and end follow its segments. If the kind changed on one side,
    // half of a bottle and half of a breastfeed would not be a feed.
    mergeTogether: (local, remote) => {
      if (local.kind !== remote.kind) {
        return ["kind", "startedAt", "endedAt", "segments", "bottleMl", "bottleContents"];
      }
      return local.kind === "breast" ? ["startedAt", "endedAt", "segments"] : [];
    },
    isValid: endsAfterStart,
  },
  weight: {
    table: "weights",
    hasBaby: true,
    fields: { measuredOn: date("measured_on"), weightG: plain("weight_g"), note: plain("note") },
  },
  height: {
    table: "heights",
    hasBaby: true,
    fields: { measuredOn: date("measured_on", "measured_at"), heightCm: plain("height_cm"), note: plain("note") },
  },
  diaper: {
    table: "diapers",
    hasBaby: true,
    fields: { kind: plain("kind"), at: instant("at"), poopColor: plain("poop_color"), note: plain("note") },
    normalize: (row) => (row.kind === "pee" ? { ...row, poopColor: null } : row),
    mergeTogether: () => ["kind", "poopColor"],
  },
  sleep: {
    table: "sleeps",
    hasBaby: true,
    fields: { startedAt: instant("started_at"), endedAt: instant("ended_at"), note: plain("note") },
    isValid: endsAfterStart,
  },
  tummy: {
    table: "tummy_times",
    hasBaby: true,
    fields: { startedAt: instant("started_at"), endedAt: instant("ended_at"), note: plain("note") },
    isValid: endsAfterStart,
  },
};

export const SYNC_ENTITIES = Object.keys(ENTITIES) as SyncEntity[];

/** A row as SQLite or PostgREST returns it, keyed by column. */
export type ColumnValues = Record<string, unknown>;

/** The entity's descriptor with its row type widened, for code that handles any entity. */
type AnyRow = EntityRows[SyncEntity];
type AnyDescriptor = Omit<Descriptor<AnyRow>, "fields"> & { fields: Record<string, Codec> };

function descriptorOf(entity: SyncEntity): AnyDescriptor {
  return ENTITIES[entity] as unknown as AnyDescriptor;
}

function normalized(entity: SyncEntity, row: AnyRow): Record<string, unknown> {
  return descriptorOf(entity).normalize?.(row) ?? row;
}

export function toLocal<E extends SyncEntity>(entity: E, row: EntityRows[E]): Record<string, SqlValue> {
  const { fields, hasBaby } = descriptorOf(entity);
  const values = normalized(entity, row);
  const columns: Record<string, SqlValue> = { id: row.id, household_id: row.householdId };
  if (hasBaby) columns.baby_id = values.babyId as string;
  for (const [field, codec] of Object.entries(fields)) columns[codec.local] = codec.toLocal(values[field] ?? null);
  columns.created_by = row.createdBy ?? null;
  columns.created_at = row.createdAt;
  columns.updated_at = row.updatedAt;
  columns.deleted_at = row.deletedAt;
  return columns;
}

export function fromLocal<E extends SyncEntity>(entity: E, columns: ColumnValues): EntityRows[E] {
  const { fields, hasBaby } = descriptorOf(entity);
  const row: Record<string, unknown> = {
    id: columns.id,
    householdId: columns.household_id,
    ...(hasBaby ? { babyId: columns.baby_id } : {}),
    createdBy: columns.created_by,
    createdAt: columns.created_at,
    updatedAt: columns.updated_at,
    deletedAt: columns.deleted_at,
  };
  for (const [field, codec] of Object.entries(fields)) row[field] = codec.fromLocal(columns[codec.local]);
  return normalized(entity, row as unknown as AnyRow) as unknown as EntityRows[E];
}

export function fromRemote<E extends SyncEntity>(entity: E, columns: ColumnValues): EntityRows[E] {
  const { fields, hasBaby } = descriptorOf(entity);
  const row: Record<string, unknown> = {
    id: columns.id,
    householdId: columns.household_id,
    ...(hasBaby ? { babyId: columns.baby_id } : {}),
    createdBy: columns.created_by,
    createdAt: isoOrNull(columns.created_at),
    updatedAt: isoOrNull(columns.updated_at),
    deletedAt: isoOrNull(columns.deleted_at),
  };
  for (const [field, codec] of Object.entries(fields)) row[field] = codec.fromRemote(columns[codec.remote]);
  return normalized(entity, row as unknown as AnyRow) as unknown as EntityRows[E];
}

/** The columns an update may change. The server owns the rest. */
export function toRemoteUpdate<E extends SyncEntity>(entity: E, row: EntityRows[E]): ColumnValues {
  const values = normalized(entity, row);
  const columns: ColumnValues = { deleted_at: row.deletedAt };
  for (const [field, codec] of Object.entries(descriptorOf(entity).fields)) columns[codec.remote] = values[field] ?? null;
  return columns;
}

export function toRemoteInsert<E extends SyncEntity>(entity: E, row: EntityRows[E], userId: string): ColumnValues {
  return {
    ...toRemoteUpdate(entity, row),
    id: row.id,
    household_id: row.householdId,
    ...("babyId" in row ? { baby_id: row.babyId } : {}),
    created_by: userId,
    created_at: row.createdAt,
  };
}

function sameField(entity: SyncEntity, field: string, left: AnyRow, right: AnyRow): boolean {
  const codec = descriptorOf(entity).fields[field]!;
  return codec.toLocal(normalized(entity, left)[field] ?? null) === codec.toLocal(normalized(entity, right)[field] ?? null);
}

/** Same to a person reading the log. Server stamps are not compared. */
export function sameContent<E extends SyncEntity>(entity: E, left: EntityRows[E], right: EntityRows[E]): boolean {
  return (
    left.deletedAt === right.deletedAt &&
    Object.keys(descriptorOf(entity).fields).every((field) => sameField(entity, field, left, right))
  );
}

/**
 * Three-way merge of a row edited on this phone and on the server since `base`.
 *
 * - A delete on either side wins, unless this phone undid the delete it started from.
 * - A field changed on one side keeps that change.
 * - A field changed on both sides takes this phone's value: it reaches the server last.
 *
 * Without a base (a row queued by an app version that did not keep one) nothing says
 * which fields were edited here, so all of them count as edited.
 */
export function mergeRows<E extends SyncEntity>(
  entity: E,
  base: EntityRows[E] | null,
  local: EntityRows[E],
  remote: EntityRows[E],
): EntityRows[E] {
  const restored = Boolean(base?.deletedAt) && !local.deletedAt;
  if (remote.deletedAt && !restored) return remote;
  if (local.deletedAt) return { ...remote, deletedAt: local.deletedAt };

  const { fields, mergeTogether, isValid } = descriptorOf(entity);
  const together = (mergeTogether?.(local, remote) ?? []) as string[];
  const alone = Object.keys(fields).filter((field) => !together.includes(field));
  const take = (names: string[]) =>
    Object.fromEntries(names.map((field) => [field, (local as unknown as Record<string, unknown>)[field]]));

  let merged = restored ? { ...remote, deletedAt: null } : { ...remote };
  for (const group of [together, ...alone.map((field) => [field])]) {
    if (!base || group.some((field) => !sameField(entity, field, base, local))) {
      merged = { ...merged, ...take(group) };
    }
  }
  // Each edit was valid alone but not combined, such as an end before the other's start.
  return isValid && !isValid(merged) ? { ...merged, ...take(Object.keys(fields)) } : merged;
}

function endsAfterStart(row: { startedAt: string; endedAt: string | null }): boolean {
  return row.endedAt == null || Date.parse(row.endedAt) >= Date.parse(row.startedAt);
}

function isoOrNull(value: unknown): string | null {
  if (value == null) return null;
  const parsed = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

function readSegments(value: unknown): Segment[] {
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value) as unknown;
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  return parsed.flatMap((item: Partial<Segment> | null) =>
    item && (item.side === "left" || item.side === "right") && typeof item.startedAt === "string"
      ? [{ side: item.side, startedAt: item.startedAt, endedAt: typeof item.endedAt === "string" ? item.endedAt : null }]
      : [],
  );
}

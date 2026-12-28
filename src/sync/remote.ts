import type { ColumnValues, SyncEntity } from "@/data/entities";

export type SyncUser = { id: string; email: string | null };
export type HouseholdMember = { userId: string; role: "owner" | "caregiver"; displayName: string };
export type HouseholdChoice = { id: string; name: string };
export type Invite = { code: string; expiresAt: string };

/** A synced row as the server stores it. */
export type RemoteRow = ColumnValues & { id: string; household_id: string; revision: number };

/**
 * Everything the sync engine asks of the server. Each call is one request and either
 * returns or throws the server's error. Tests implement it on a real Postgres.
 */
export interface Remote {
  /** The signed-in user, or null. Throws when the session exists but could not be refreshed. */
  currentUser(): Promise<SyncUser | null>;
  refreshSession(): Promise<void>;

  listHouseholds(userId: string): Promise<HouseholdChoice[]>;
  listMembers(householdId: string): Promise<HouseholdMember[]>;
  createHousehold(name: string, displayName: string): Promise<string>;
  hasBabies(householdId: string): Promise<boolean>;
  createInvite(householdId: string): Promise<Invite>;
  acceptInvite(code: string, displayName: string): Promise<string>;
  removeMember(householdId: string, userId: string): Promise<void>;
  leaveHousehold(householdId: string): Promise<void>;

  /** The revision of the household's latest committed write. */
  householdRevision(householdId: string): Promise<number>;
  /** Rows with `after < revision <= upTo`, lowest revision first. */
  listRows(
    entity: SyncEntity,
    householdId: string,
    range: { after: number; upTo: number; limit: number },
  ): Promise<RemoteRow[]>;
  readRow(entity: SyncEntity, id: string): Promise<RemoteRow | null>;
  insertRow(entity: SyncEntity, values: ColumnValues): Promise<RemoteRow>;
  /** Null when the row is no longer at `revision`. */
  updateRow(entity: SyncEntity, id: string, revision: number, values: ColumnValues): Promise<RemoteRow | null>;
}

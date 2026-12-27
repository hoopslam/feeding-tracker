import type { LocalStore } from "@/data/localStore";
import type { Remote, SyncUser } from "@/sync/remote";

const lastHouseholdKey = (userId: string) => `lastHousehold:${userId}`;

/**
 * Choose the household this account syncs on this phone, and make it the active one.
 * Null when there is nothing to sync yet: no membership, and no baby logged here.
 *
 * Rows change household only here, and only a log that no account has ever synced: the first
 * sign-in takes it into the account. Another account's rows stay in their household, with
 * their queued edits, until that account signs in again.
 */
export async function resolveHousehold(store: LocalStore, remote: Remote, user: SyncUser): Promise<string | null> {
  const joined = (await remote.listHouseholds(user.id)).map((household) => household.id);
  const active = await store.getHouseholdId();
  if (joined.includes(active)) {
    await rememberHousehold(store, user.id, active);
    return active;
  }

  const unclaimed = await store.isUnclaimed(active);
  const baby = unclaimed ? await store.getBaby() : null;
  const last = await store.getSetting(lastHouseholdKey(user.id));
  const existing = last && joined.includes(last) ? last : joined[0];
  if (!existing && !baby) {
    // Do not leave someone else's log on screen for an account that cannot sync it.
    if (!unclaimed) await store.startEmptyHousehold();
    return null;
  }

  const target = existing ?? (await remote.createHousehold(baby?.name || "Family", displayNameFor(user.email)));
  if (baby && (!existing || !(await remote.hasBabies(existing)))) {
    await store.claimHousehold(active, target);
  } else {
    await store.setSetting("householdId", target);
  }
  await rememberHousehold(store, user.id, target);
  return target;
}

export async function rememberHousehold(store: LocalStore, userId: string, householdId: string): Promise<void> {
  const key = lastHouseholdKey(userId);
  if ((await store.getSetting(key)) !== householdId) await store.setSetting(key, householdId);
}

export function displayNameFor(email: string | null): string {
  return email?.split("@")[0]?.trim().slice(0, 40) || "Parent";
}

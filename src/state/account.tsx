import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { useLog, useLogStore } from "@/state/log";
import { completeAuthFromUrl } from "@/sync/auth";
import {
  acceptInviteCode,
  activateHousehold,
  leaveHousehold,
  startSync,
  syncNow,
  type HouseholdMember,
  type SyncSnapshot,
} from "@/sync/engine";

type Account = SyncSnapshot & {
  signedIn: boolean;
  /** An emailed sign-in link did not work. */
  linkFailed: boolean;
};

/** Commands that can change which log this phone shows, so each one reads the log again. */
type AccountActions = {
  joinHousehold: (code: string) => Promise<void>;
  switchHousehold: (householdId: string) => Promise<void>;
  leaveHousehold: () => Promise<void>;
  /** False when the link was not a sign-in link or did not work. */
  completeAuthLink: (url: string | null) => Promise<boolean>;
};

type People = { members: readonly HouseholdMember[]; userId: string | null };

const SIGNED_OUT: SyncSnapshot = {
  phase: "signed-out",
  userId: null,
  email: null,
  lastSyncedAt: null,
  message: null,
  members: [],
  pending: 0,
  deferred: 0,
};

const AccountContext = createContext<Account | null>(null);
const AccountActionsContext = createContext<AccountActions | null>(null);
const PeopleContext = createContext<People>({ members: [], userId: null });

export function AccountProvider({ children }: { children: ReactNode }) {
  const { reload } = useLogStore();
  const { status } = useLog();
  const [snapshot, setSnapshot] = useState(SIGNED_OUT);
  const [linkFailed, setLinkFailed] = useState(false);

  useEffect(() => {
    if (status !== "ready") return;
    return startSync({ reload, onStatus: setSnapshot });
  }, [reload, status]);

  const actions = useMemo<AccountActions>(
    () => ({
      joinHousehold: async (code) => {
        await acceptInviteCode(code);
        await reload();
      },
      switchHousehold: async (householdId) => {
        await activateHousehold(householdId);
        await reload();
      },
      leaveHousehold: async () => {
        await leaveHousehold();
        await reload();
      },
      completeAuthLink: async (url) => {
        setLinkFailed(false);
        try {
          if (!(await completeAuthFromUrl(url))) return false;
        } catch {
          setLinkFailed(true);
          return false;
        }
        await syncNow();
        return true;
      },
    }),
    [reload],
  );

  const account = useMemo<Account>(
    () => ({ ...snapshot, linkFailed, signedIn: snapshot.phase !== "signed-out" && snapshot.email != null }),
    [snapshot, linkFailed],
  );

  // Sync publishes a snapshot several times per cycle. The log only needs to know who is in
  // the household, so it gets a value that changes when the people do.
  const peopleKey = JSON.stringify([snapshot.members, snapshot.userId]);
  const people = useMemo<People>(() => {
    const [members, userId] = JSON.parse(peopleKey) as [HouseholdMember[], string | null];
    return { members, userId };
  }, [peopleKey]);

  return (
    <AccountActionsContext.Provider value={actions}>
      <PeopleContext.Provider value={people}>
        <AccountContext.Provider value={account}>{children}</AccountContext.Provider>
      </PeopleContext.Provider>
    </AccountActionsContext.Provider>
  );
}

export function useAccount(): Account {
  const value = useContext(AccountContext);
  if (!value) throw new Error("useAccount must be used inside AccountProvider");
  return value;
}

export function useAccountActions(): AccountActions {
  const value = useContext(AccountActionsContext);
  if (!value) throw new Error("useAccountActions must be used inside AccountProvider");
  return value;
}

export function usePeople(): People {
  return useContext(PeopleContext);
}

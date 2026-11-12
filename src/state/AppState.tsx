import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { enableReminders, syncLocalReminders } from "@/care/notify";
import { reminderPlans } from "@/care/reminders";
import { getRepository } from "@/data/sqliteRepository";
import type { Baby, Diaper, Feed, HeightEntry, Sleep, Todo, VaccineRecord, WeightEntry, WeightUnit } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { migrateTheme, setThemeChoice, type ThemeChoice } from "@/ui/theme";
import { formatDay } from "@/i18n/format";
import { completeAuthFromUrl, sendEmailCode, signOutAccount, verifyEmailCode } from "@/sync/auth";
import { signInWithGoogle, signOutGoogle } from "@/sync/google";
import {
  acceptInviteCode,
  activateHousehold,
  createInvite,
  listMyHouseholds,
  rememberInvite,
  startSync,
  syncNow,
  type HouseholdChoice,
  type SyncSnapshot,
} from "@/sync/engine";

type AppData = {
  ready: boolean;
  error: string | null;
  householdId: string;
  baby: Baby | null;
  feeds: Feed[];
  weights: WeightEntry[];
  heights: HeightEntry[];
  diapers: Diaper[];
  sleeps: Sleep[];
  vaccines: VaccineRecord[];
  todos: Todo[];
  locale: Locale;
  weightUnit: WeightUnit;
  theme: ThemeChoice;
  setTheme: (theme: ThemeChoice) => Promise<void>;
  remindersEnabled: boolean;
  remindersDenied: boolean;
  persistBaby: (baby: Baby) => Promise<void>;
  persistFeed: (feed: Feed) => Promise<void>;
  persistBatch: (items: import("@/data/repository").SessionWrite[]) => Promise<void>;
  removeFeed: (id: string) => Promise<void>;
  persistWeight: (weight: WeightEntry) => Promise<void>;
  removeWeight: (id: string) => Promise<void>;
  persistHeight: (height: HeightEntry) => Promise<void>;
  removeHeight: (id: string) => Promise<void>;
  persistDiaper: (row: Diaper) => Promise<void>;
  removeDiaper: (id: string) => Promise<void>;
  persistSleep: (row: Sleep) => Promise<void>;
  removeSleep: (id: string) => Promise<void>;
  persistVaccine: (row: VaccineRecord) => Promise<void>;
  removeVaccine: (id: string) => Promise<void>;
  persistTodo: (row: Todo) => Promise<void>;
  removeTodo: (id: string) => Promise<void>;
  setRemindersEnabled: (enabled: boolean) => Promise<void>;
  setLocale: (locale: Locale) => Promise<void>;
  setWeightUnit: (unit: WeightUnit) => Promise<void>;
  getSetting: (key: string) => Promise<string | null>;
  setSetting: (key: string, value: string) => Promise<void>;
  account: SyncSnapshot;
  sendCode: (email: string) => Promise<void>;
  verifyCode: (email: string, code: string) => Promise<void>;
  completeAuthLink: (url: string | null) => Promise<boolean>;
  authProblem: string | null;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  createInvite: () => Promise<{ code: string; expiresAt: string; link: string }>;
  acceptCode: (code: string) => Promise<void>;
  listHouseholds: () => Promise<HouseholdChoice[]>;
  useHousehold: (householdId: string) => Promise<void>;
  syncNow: () => Promise<void>;
  rememberInvite: (code: string) => Promise<void>;
};

const AppContext = createContext<AppData | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [householdId, setHouseholdId] = useState("");
  const [baby, setBaby] = useState<Baby | null>(null);
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [weights, setWeights] = useState<WeightEntry[]>([]);
  const [heights, setHeights] = useState<HeightEntry[]>([]);
  const [diapers, setDiapers] = useState<Diaper[]>([]);
  const [sleeps, setSleeps] = useState<Sleep[]>([]);
  const [vaccines, setVaccines] = useState<VaccineRecord[]>([]);
  const [todos, setTodos] = useState<Todo[]>([]);
  const [locale, setLocaleState] = useState<Locale>("en");
  const [weightUnit, setWeightUnitState] = useState<WeightUnit>("kg");
  const [theme, setThemeState] = useState<ThemeChoice>("night");
  const [remindersEnabled, setRemindersEnabledState] = useState(false);
  const [remindersDenied, setRemindersDenied] = useState(false);
  const [authProblem, setAuthProblem] = useState<string | null>(null);
  const [account, setAccount] = useState<SyncSnapshot>({
    phase: "signed-out",
    email: null,
    lastSyncedAt: null,
    message: null,
    members: [],
    deferred: 0,
  });

  const reload = useCallback(async () => {
    const repository = await getRepository();
    const [nextHousehold, nextBaby, language, unit, savedTheme, reminders] = await Promise.all([
      repository.getHouseholdId(),
      repository.getBaby(),
      repository.getSetting("locale"),
      repository.getSetting("weightUnit"),
      repository.getSetting("theme"),
      repository.getSetting("remindersEnabled"),
    ]);
    if (nextBaby) await repository.keepNewestOpen(nextBaby.id, new Date().toISOString());
    const nextFeeds = nextBaby ? await repository.listFeeds(nextBaby.id) : [];
    const nextWeights = nextBaby ? await repository.listWeights(nextBaby.id) : [];
    const nextHeights = nextBaby ? await repository.listHeights(nextBaby.id) : [];
    const nextDiapers = nextBaby ? await repository.listDiapers(nextBaby.id) : [];
    const nextSleeps = nextBaby ? await repository.listSleeps(nextBaby.id) : [];
    const nextVaccines = nextBaby ? await repository.listVaccines(nextBaby.id) : [];
    const nextTodos = nextBaby ? await repository.listTodos(nextBaby.id) : [];
    setHouseholdId(nextHousehold);
    setBaby(nextBaby);
    setFeeds(nextFeeds);
    setWeights(nextWeights);
    setHeights(nextHeights);
    setDiapers(nextDiapers);
    setSleeps(nextSleeps);
    setVaccines(nextVaccines);
    setTodos(nextTodos);
    setLocaleState(language === "ko" || language === "en" ? language : "en");
    setWeightUnitState(unit === "lbs" ? "lbs" : "kg");
    const nextTheme = migrateTheme(savedTheme);
    setThemeState(nextTheme);
    setThemeChoice(nextTheme);
    if (savedTheme !== nextTheme) void repository.setSetting("theme", nextTheme);
    setRemindersEnabledState(reminders === "1");
  }, []);

  useEffect(() => {
    let cancelled = false;
    reload()
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        setError(caught instanceof Error ? caught.message : "Could not open the log.");
        setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  useEffect(() => {
    if (!ready) return;
    return startSync({ reload, onStatus: setAccount });
  }, [ready, reload]);

  useEffect(() => {
    if (!ready || !baby) return;
    const plans = reminderPlans({
      birthDate: baby.birthDate,
      locale,
      vaccines,
      todos,
      now: new Date(),
    });
    void syncLocalReminders(plans, remindersEnabled, (dueOn) =>
      translate(locale, "careReminderBody", { date: formatDay(dueOn, locale) }),
    );
  }, [ready, baby, locale, vaccines, todos, remindersEnabled]);

  const persistBaby = useCallback(
    async (next: Baby) => {
      const repository = await getRepository();
      await repository.saveBaby(next);
      await reload();
    },
    [reload],
  );

  const persistFeed = useCallback(
    async (feed: Feed) => {
      const repository = await getRepository();
      await repository.saveFeed(feed);
      await reload();
    },
    [reload],
  );

  const persistBatch = useCallback(
    async (items: import("@/data/repository").SessionWrite[]) => {
      const repository = await getRepository();
      await repository.commitBatch(items);
      await reload();
    },
    [reload],
  );

  const removeFeed = useCallback(
    async (id: string) => {
      const repository = await getRepository();
      await repository.softDeleteFeed(id, new Date().toISOString());
      await reload();
    },
    [reload],
  );

  const persistWeight = useCallback(
    async (weight: WeightEntry) => {
      const repository = await getRepository();
      await repository.saveWeight(weight);
      await reload();
    },
    [reload],
  );

  const removeWeight = useCallback(
    async (id: string) => {
      const repository = await getRepository();
      await repository.softDeleteWeight(id, new Date().toISOString());
      await reload();
    },
    [reload],
  );

  const persistHeight = useCallback(
    async (height: HeightEntry) => {
      const repository = await getRepository();
      await repository.saveHeight(height);
      await reload();
    },
    [reload],
  );

  const removeHeight = useCallback(
    async (id: string) => {
      const repository = await getRepository();
      await repository.softDeleteHeight(id, new Date().toISOString());
      await reload();
    },
    [reload],
  );

  const persistDiaper = useCallback(
    async (row: Diaper) => {
      const repository = await getRepository();
      await repository.saveDiaper(row);
      await reload();
    },
    [reload],
  );

  const removeDiaper = useCallback(
    async (id: string) => {
      const repository = await getRepository();
      await repository.softDeleteDiaper(id, new Date().toISOString());
      await reload();
    },
    [reload],
  );

  const persistSleep = useCallback(
    async (row: Sleep) => {
      const repository = await getRepository();
      await repository.saveSleep(row);
      await reload();
    },
    [reload],
  );

  const removeSleep = useCallback(
    async (id: string) => {
      const repository = await getRepository();
      await repository.softDeleteSleep(id, new Date().toISOString());
      await reload();
    },
    [reload],
  );

  const persistVaccine = useCallback(
    async (row: VaccineRecord) => {
      const repository = await getRepository();
      await repository.saveVaccine(row);
      await reload();
    },
    [reload],
  );

  const removeVaccine = useCallback(
    async (id: string) => {
      const repository = await getRepository();
      await repository.softDeleteVaccine(id, new Date().toISOString());
      await reload();
    },
    [reload],
  );

  const persistTodo = useCallback(
    async (row: Todo) => {
      const repository = await getRepository();
      await repository.saveTodo(row);
      await reload();
    },
    [reload],
  );

  const removeTodo = useCallback(
    async (id: string) => {
      const repository = await getRepository();
      await repository.softDeleteTodo(id, new Date().toISOString());
      await reload();
    },
    [reload],
  );

  const setRemindersEnabled = useCallback(async (enabled: boolean) => {
    const repository = await getRepository();
    if (enabled) {
      const allowed = await enableReminders();
      if (!allowed) {
        setRemindersDenied(true);
        await repository.setSetting("remindersEnabled", "0");
        setRemindersEnabledState(false);
        return;
      }
    }
    setRemindersDenied(false);
    await repository.setSetting("remindersEnabled", enabled ? "1" : "0");
    setRemindersEnabledState(enabled);
  }, []);

  const setLocale = useCallback(
    async (next: Locale) => {
      const repository = await getRepository();
      await repository.setSetting("locale", next);
      setLocaleState(next);
    },
    [],
  );

  const setWeightUnit = useCallback(async (next: WeightUnit) => {
    const repository = await getRepository();
    await repository.setSetting("weightUnit", next);
    setWeightUnitState(next);
  }, []);

  const setTheme = useCallback(async (next: ThemeChoice) => {
    const repository = await getRepository();
    await repository.setSetting("theme", next);
    setThemeState(next);
    setThemeChoice(next);
  }, []);

  const getSetting = useCallback(async (key: string) => {
    const repository = await getRepository();
    return repository.getSetting(key);
  }, []);

  const setSetting = useCallback(async (key: string, value: string) => {
    const repository = await getRepository();
    await repository.setSetting(key, value);
  }, []);

  const sendCode = useCallback(async (email: string) => {
    await sendEmailCode(email);
  }, []);

  const verifyCode = useCallback(async (email: string, token: string) => {
    await verifyEmailCode(email, token);
    setAuthProblem(null);
    await syncNow();
  }, []);

  const completeAuthLink = useCallback(async (url: string | null) => {
    setAuthProblem(null);
    try {
      const done = await completeAuthFromUrl(url);
      if (!done) return false;
      await syncNow();
      return true;
    } catch (caught) {
      setAuthProblem(caught instanceof Error ? caught.message : "auth");
      return false;
    }
  }, []);

  const continueWithGoogle = useCallback(async () => {
    await signInWithGoogle();
    await syncNow();
  }, []);

  const signOut = useCallback(async () => {
    await signOutGoogle();
    await signOutAccount();
  }, []);

  const makeInvite = useCallback(async () => createInvite(), []);

  const acceptCode = useCallback(async (inviteCode: string) => {
    await acceptInviteCode(inviteCode);
    await reload();
  }, [reload]);

  const listHouseholds = useCallback(async () => listMyHouseholds(), []);

  const useHousehold = useCallback(async (nextHouseholdId: string) => {
    await activateHousehold(nextHouseholdId);
    await reload();
  }, [reload]);

  const sync = useCallback(async () => {
    await syncNow();
  }, []);

  const storeInvite = useCallback(async (inviteCode: string) => {
    await rememberInvite(inviteCode);
  }, []);

  const value = useMemo<AppData>(
    () => ({
      ready,
      error,
      householdId,
      baby,
      feeds,
      weights,
      heights,
      diapers,
      sleeps,
      vaccines,
      todos,
      locale,
      weightUnit,
      remindersEnabled,
      remindersDenied,
      persistBaby,
      persistFeed,
      persistBatch,
      removeFeed,
      persistWeight,
      removeWeight,
      persistHeight,
      removeHeight,
      persistDiaper,
      removeDiaper,
      persistSleep,
      removeSleep,
      persistVaccine,
      removeVaccine,
      persistTodo,
      removeTodo,
      setRemindersEnabled,
      setLocale,
      setWeightUnit,
      theme,
      setTheme,
      getSetting,
      setSetting,
      account,
      sendCode,
      verifyCode,
      completeAuthLink,
      authProblem,
      signInWithGoogle: continueWithGoogle,
      signOut,
      createInvite: makeInvite,
      acceptCode,
      listHouseholds,
      useHousehold,
      syncNow: sync,
      rememberInvite: storeInvite,
    }),
    [
      ready,
      error,
      householdId,
      baby,
      feeds,
      weights,
      heights,
      diapers,
      sleeps,
      vaccines,
      todos,
      locale,
      weightUnit,
      remindersEnabled,
      remindersDenied,
      persistBaby,
      persistFeed,
      persistBatch,
      removeFeed,
      persistWeight,
      removeWeight,
      persistHeight,
      removeHeight,
      persistDiaper,
      removeDiaper,
      persistSleep,
      removeSleep,
      persistVaccine,
      removeVaccine,
      persistTodo,
      removeTodo,
      setRemindersEnabled,
      setLocale,
      setWeightUnit,
      theme,
      setTheme,
      getSetting,
      setSetting,
      account,
      sendCode,
      verifyCode,
      completeAuthLink,
      authProblem,
      continueWithGoogle,
      signOut,
      makeInvite,
      acceptCode,
      listHouseholds,
      useHousehold,
      sync,
      storeInvite,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppData {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside AppStateProvider");
  return value;
}

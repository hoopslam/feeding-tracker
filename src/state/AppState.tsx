import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { getRepository } from "@/data/sqliteRepository";
import type { Baby, Feed, WeightEntry, WeightUnit } from "@/domain/types";
import type { Locale } from "@/i18n";

type AppData = {
  ready: boolean;
  error: string | null;
  householdId: string;
  baby: Baby | null;
  feeds: Feed[];
  weights: WeightEntry[];
  locale: Locale;
  weightUnit: WeightUnit;
  persistBaby: (baby: Baby) => Promise<void>;
  persistFeed: (feed: Feed) => Promise<void>;
  removeFeed: (id: string) => Promise<void>;
  persistWeight: (weight: WeightEntry) => Promise<void>;
  removeWeight: (id: string) => Promise<void>;
  setLocale: (locale: Locale) => Promise<void>;
  setWeightUnit: (unit: WeightUnit) => Promise<void>;
  getSetting: (key: string) => Promise<string | null>;
  setSetting: (key: string, value: string) => Promise<void>;
  exportData: () => Promise<{
    exportedAt: string;
    babies: Baby[];
    feeds: Feed[];
    weights: WeightEntry[];
  }>;
};

const AppContext = createContext<AppData | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [householdId, setHouseholdId] = useState("");
  const [baby, setBaby] = useState<Baby | null>(null);
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [weights, setWeights] = useState<WeightEntry[]>([]);
  const [locale, setLocaleState] = useState<Locale>("en");
  const [weightUnit, setWeightUnitState] = useState<WeightUnit>("kg");

  const reload = useCallback(async () => {
    const repository = await getRepository();
    const [nextHousehold, nextBaby, language, unit] = await Promise.all([
      repository.getHouseholdId(),
      repository.getBaby(),
      repository.getSetting("locale"),
      repository.getSetting("weightUnit"),
    ]);
    const nextFeeds = nextBaby ? await repository.listFeeds(nextBaby.id) : [];
    const nextWeights = nextBaby ? await repository.listWeights(nextBaby.id) : [];
    setHouseholdId(nextHousehold);
    setBaby(nextBaby);
    setFeeds(nextFeeds);
    setWeights(nextWeights);
    setLocaleState(language === "ko" || language === "en" ? language : "en");
    setWeightUnitState(unit === "g" ? "g" : "kg");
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

  const getSetting = useCallback(async (key: string) => {
    const repository = await getRepository();
    return repository.getSetting(key);
  }, []);

  const setSetting = useCallback(async (key: string, value: string) => {
    const repository = await getRepository();
    await repository.setSetting(key, value);
  }, []);

  const exportData = useCallback(async () => {
    const repository = await getRepository();
    const rows = await repository.exportRows();
    return { exportedAt: new Date().toISOString(), ...rows };
  }, []);

  const value = useMemo<AppData>(
    () => ({
      ready,
      error,
      householdId,
      baby,
      feeds,
      weights,
      locale,
      weightUnit,
      persistBaby,
      persistFeed,
      removeFeed,
      persistWeight,
      removeWeight,
      setLocale,
      setWeightUnit,
      getSetting,
      setSetting,
      exportData,
    }),
    [
      ready,
      error,
      householdId,
      baby,
      feeds,
      weights,
      locale,
      weightUnit,
      persistBaby,
      persistFeed,
      removeFeed,
      persistWeight,
      removeWeight,
      setLocale,
      setWeightUnit,
      getSetting,
      setSetting,
      exportData,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppData {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside AppStateProvider");
  return value;
}

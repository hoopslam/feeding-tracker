import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { getRepository } from "@/data/sqliteRepository";
import type { WeightUnit } from "@/domain/types";
import { translate, type Locale, type Translate } from "@/i18n";
import { migrateTheme, setThemeChoice, type ThemeChoice } from "@/ui/theme";

/** One kind of entry, as the folder tabs name it. */
export type EntryTab = "feed" | "change" | "sleep";

/** Which entries Home lists. Saved under the names that builds up to 1.3.38 used, which had no "all". */
export type HomeTab = EntryTab | "all";

type Settings = {
  ready: boolean;
  locale: Locale;
  weightUnit: WeightUnit;
  /** Off hides sleep from the screens. Nothing that was logged is removed. */
  trackSleep: boolean;
  homeTab: HomeTab;
  setLocale: (locale: Locale) => Promise<void>;
  setWeightUnit: (unit: WeightUnit) => Promise<void>;
  setTrackSleep: (on: boolean) => Promise<void>;
  setTheme: (theme: ThemeChoice) => Promise<void>;
  setHomeTab: (tab: HomeTab) => void;
  /** Reads the saved settings again after the database could not be opened. */
  reload: () => Promise<void>;
};

const SettingsContext = createContext<Settings | null>(null);

/** Used only until the saved language is known, which includes the "could not open" screen. */
function deviceLocale(): Locale {
  return Intl.DateTimeFormat().resolvedOptions().locale.startsWith("ko") ? "ko" : "en";
}

type SavedSettings = { locale: Locale; weightUnit: WeightUnit; trackSleep: boolean; theme: ThemeChoice; homeTab: HomeTab };

/** Null when the database cannot be opened. The log opens the same one and shows the error. */
async function readSettings(): Promise<SavedSettings | null> {
  try {
    const repository = await getRepository();
    const [locale, unit, trackSleep, theme, homeTab] = await Promise.all([
      repository.getSetting("locale"),
      repository.getSetting("weightUnit"),
      repository.getSetting("trackSleep"),
      repository.getSetting("theme"),
      repository.getSetting("homeTab"),
    ]);
    return {
      locale: locale === "ko" ? "ko" : "en",
      weightUnit: unit === "lbs" ? "lbs" : "kg",
      trackSleep: trackSleep !== "off",
      theme: migrateTheme(theme),
      homeTab: homeTab === "change" || homeTab === "sleep" || homeTab === "all" ? homeTab : "feed",
    };
  } catch {
    return null;
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [locale, setLocaleState] = useState<Locale>(deviceLocale);
  const [weightUnit, setWeightUnitState] = useState<WeightUnit>("kg");
  const [trackSleep, setTrackSleepState] = useState(true);
  const [homeTab, setHomeTabState] = useState<HomeTab>("feed");

  const show = useCallback((saved: SavedSettings | null) => {
    if (saved) {
      setLocaleState(saved.locale);
      setWeightUnitState(saved.weightUnit);
      setTrackSleepState(saved.trackSleep);
      setThemeChoice(saved.theme);
      setHomeTabState(saved.homeTab);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    void readSettings().then(show);
  }, [show]);

  const value = useMemo<Settings>(
    () => ({
      ready,
      locale,
      weightUnit,
      trackSleep,
      homeTab,
      reload: async () => show(await readSettings()),
      setLocale: async (next) => {
        await (await getRepository()).setSetting("locale", next);
        setLocaleState(next);
      },
      setWeightUnit: async (next) => {
        await (await getRepository()).setSetting("weightUnit", next);
        setWeightUnitState(next);
      },
      setTrackSleep: async (on) => {
        await (await getRepository()).setSetting("trackSleep", on ? "on" : "off");
        setTrackSleepState(on);
      },
      setTheme: async (next) => {
        await (await getRepository()).setSetting("theme", next);
        setThemeChoice(next);
      },
      setHomeTab: (next) => {
        setHomeTabState(next);
        // Only a convenience, so the list changes at once and a failed save is not worth a message.
        void getRepository()
          .then((repository) => repository.setSetting("homeTab", next))
          .catch(() => undefined);
      },
    }),
    [ready, locale, weightUnit, trackSleep, homeTab, show],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Settings {
  const value = useContext(SettingsContext);
  if (!value) throw new Error("useSettings must be used inside SettingsProvider");
  return value;
}

export function useT(): Translate {
  const { locale } = useSettings();
  return useCallback((key, vars) => translate(locale, key, vars), [locale]);
}

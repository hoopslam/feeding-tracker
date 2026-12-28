import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import { getRepository } from "@/data/sqliteRepository";
import type { WeightUnit } from "@/domain/types";
import { translate, type Locale, type Translate } from "@/i18n";
import { migrateTheme, setThemeChoice, type ThemeChoice } from "@/ui/theme";

type Settings = {
  ready: boolean;
  locale: Locale;
  weightUnit: WeightUnit;
  setLocale: (locale: Locale) => Promise<void>;
  setWeightUnit: (unit: WeightUnit) => Promise<void>;
  setTheme: (theme: ThemeChoice) => Promise<void>;
  /** Reads the saved settings again after the database could not be opened. */
  reload: () => Promise<void>;
};

const SettingsContext = createContext<Settings | null>(null);

/** Used only until the saved language is known, which includes the "could not open" screen. */
function deviceLocale(): Locale {
  return Intl.DateTimeFormat().resolvedOptions().locale.startsWith("ko") ? "ko" : "en";
}

type SavedSettings = { locale: Locale; weightUnit: WeightUnit; theme: ThemeChoice };

/** Null when the database cannot be opened. The log opens the same one and shows the error. */
async function readSettings(): Promise<SavedSettings | null> {
  try {
    const repository = await getRepository();
    const [locale, unit, theme] = await Promise.all([
      repository.getSetting("locale"),
      repository.getSetting("weightUnit"),
      repository.getSetting("theme"),
    ]);
    return {
      locale: locale === "ko" ? "ko" : "en",
      weightUnit: unit === "lbs" ? "lbs" : "kg",
      theme: migrateTheme(theme),
    };
  } catch {
    return null;
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [locale, setLocaleState] = useState<Locale>(deviceLocale);
  const [weightUnit, setWeightUnitState] = useState<WeightUnit>("kg");

  const show = useCallback((saved: SavedSettings | null) => {
    if (saved) {
      setLocaleState(saved.locale);
      setWeightUnitState(saved.weightUnit);
      setThemeChoice(saved.theme);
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
      reload: async () => show(await readSettings()),
      setLocale: async (next) => {
        await (await getRepository()).setSetting("locale", next);
        setLocaleState(next);
      },
      setWeightUnit: async (next) => {
        await (await getRepository()).setSetting("weightUnit", next);
        setWeightUnitState(next);
      },
      setTheme: async (next) => {
        await (await getRepository()).setSetting("theme", next);
        setThemeChoice(next);
      },
    }),
    [ready, locale, weightUnit, show],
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

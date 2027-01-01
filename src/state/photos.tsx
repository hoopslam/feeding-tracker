import { launchImageLibraryAsync } from "expo-image-picker";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Platform } from "react-native";

import { createId } from "@/data/id";
import { dropPhoto, keepPhoto, photoUri } from "@/data/photoFiles";
import { getRepository } from "@/data/sqliteRepository";
import { MOODS, type Mood, type Photos } from "@/domain/mood";
import { useLog } from "@/state/log";

type PhotosState = {
  /** Ready to show. */
  photos: Photos;
  /** Opens the phone's photo picker. Nothing changes when it is closed without a choice. */
  pick: (mood: Mood) => Promise<void>;
  remove: (mood: Mood) => Promise<void>;
};

const PhotosContext = createContext<PhotosState | null>(null);

const settingKey = (babyId: string, mood: Mood) => `photo:${babyId}:${mood}`;

async function readPhotos(babyId: string): Promise<Photos> {
  const repository = await getRepository();
  const saved = await Promise.all(MOODS.map((mood) => repository.getSetting(settingKey(babyId, mood))));
  return Object.fromEntries(MOODS.flatMap((mood, index) => (saved[index] ? [[mood, saved[index]]] : [])));
}

/** The baby's photos. They are a setting of this phone: they are not synced, and never leave it. */
export function PhotosProvider({ children }: { children: ReactNode }) {
  const babyId = useLog().baby?.id ?? null;
  const [loaded, setLoaded] = useState<{ babyId: string; saved: Photos } | null>(null);
  const saved = loaded && loaded.babyId === babyId ? loaded.saved : null;

  useEffect(() => {
    if (!babyId) return;
    let current = true;
    readPhotos(babyId)
      .then((next) => current && setLoaded({ babyId, saved: next }))
      // The drawn character shows instead.
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [babyId]);

  /** An empty value means no photo. The old file goes only once nothing points to it. */
  const save = useCallback(
    async (mood: Mood, value: string) => {
      if (!babyId) return;
      const repository = await getRepository();
      const key = settingKey(babyId, mood);
      const old = await repository.getSetting(key);
      await repository.setSetting(key, value);
      setLoaded({ babyId, saved: await readPhotos(babyId) });
      if (old) dropPhoto(old);
    },
    [babyId],
  );

  const value = useMemo<PhotosState>(
    () => ({
      photos: Object.fromEntries(Object.entries(saved ?? {}).map(([mood, file]) => [mood, photoUri(file)])),
      pick: async (mood) => {
        const result = await launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.7,
          base64: Platform.OS === "web",
        });
        const asset = result.canceled ? null : result.assets[0];
        if (!asset) return;
        const file = await keepPhoto(asset, createId());
        try {
          await save(mood, file);
        } catch (error) {
          dropPhoto(file);
          throw error;
        }
      },
      remove: (mood) => save(mood, ""),
    }),
    [saved, save],
  );

  return <PhotosContext.Provider value={value}>{children}</PhotosContext.Provider>;
}

export function usePhotos(): PhotosState {
  const value = useContext(PhotosContext);
  if (!value) throw new Error("usePhotos must be used inside PhotosProvider");
  return value;
}

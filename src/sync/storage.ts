import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const CHUNK = 1800;

function chunkCountKey(key: string): string {
  return `${key}.n`;
}

function chunkKey(key: string, index: number): string {
  return `${key}.${index}`;
}

/**
 * Supabase sessions are larger than the Android secure-store limit.
 * Values that fit go in one entry. Larger ones are split.
 */
export const authStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === "web") return readWeb(key);
    const countRaw = await SecureStore.getItemAsync(chunkCountKey(key));
    if (!countRaw) return SecureStore.getItemAsync(key);
    const count = Number(countRaw);
    if (!Number.isFinite(count) || count < 1) return null;
    let value = "";
    for (let index = 0; index < count; index += 1) {
      const part = await SecureStore.getItemAsync(chunkKey(key, index));
      if (part == null) return null;
      value += part;
    }
    return value;
  },

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === "web") {
      writeWeb(key, value);
      return;
    }
    await authStorage.removeItem(key);
    if (value.length <= CHUNK) {
      await SecureStore.setItemAsync(key, value);
      return;
    }
    const count = Math.ceil(value.length / CHUNK);
    for (let index = 0; index < count; index += 1) {
      await SecureStore.setItemAsync(chunkKey(key, index), value.slice(index * CHUNK, (index + 1) * CHUNK));
    }
    await SecureStore.setItemAsync(chunkCountKey(key), String(count));
  },

  async removeItem(key: string): Promise<void> {
    if (Platform.OS === "web") {
      removeWeb(key);
      return;
    }
    const countRaw = await SecureStore.getItemAsync(chunkCountKey(key));
    if (countRaw) {
      const count = Number(countRaw);
      for (let index = 0; index < count; index += 1) {
        await deleteQuiet(chunkKey(key, index));
      }
      await deleteQuiet(chunkCountKey(key));
    }
    await deleteQuiet(key);
  },
};

async function deleteQuiet(key: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // Missing keys throw on some Android versions.
  }
}

function memory(): Map<string, string> {
  const scope = globalThis as { __feedAuth?: Map<string, string> };
  scope.__feedAuth ??= new Map();
  return scope.__feedAuth;
}

function readWeb(key: string): string | null {
  const storage = (globalThis as { localStorage?: { getItem: (key: string) => string | null } }).localStorage;
  if (storage) return storage.getItem(key);
  return memory().get(key) ?? null;
}

function writeWeb(key: string, value: string): void {
  const storage = (globalThis as { localStorage?: { setItem: (key: string, value: string) => void } }).localStorage;
  if (storage) {
    storage.setItem(key, value);
    return;
  }
  memory().set(key, value);
}

function removeWeb(key: string): void {
  const storage = (globalThis as { localStorage?: { removeItem: (key: string) => void } }).localStorage;
  if (storage) {
    storage.removeItem(key);
    return;
  }
  memory().delete(key);
}

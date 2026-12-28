import { beforeEach, describe, expect, it, vi } from "vitest";

import { disablePush, enablePush, getPushStatus } from "@/sync/push";

const phone = vi.hoisted(() => ({
  platform: { OS: "android" },
  constants: { expoConfig: {} as Record<string, unknown> },
  settings: new Map<string, string>(),
  permission: { granted: true, canAskAgain: true },
  userId: "user-1" as string | null,
  calls: [] as string[],
  deleteError: null as Error | null,
}));

vi.mock("react-native", () => ({ Platform: phone.platform }));
vi.mock("expo-constants", () => ({ default: phone.constants }));
vi.mock("expo-notifications", () => ({
  AndroidImportance: { DEFAULT: 3 },
  setNotificationChannelAsync: async () => phone.calls.push("channel"),
  getPermissionsAsync: async () => phone.permission,
  requestPermissionsAsync: async () => phone.permission,
  getExpoPushTokenAsync: async () => ({ data: "token" }),
  unregisterForNotificationsAsync: async () => phone.calls.push("unregister"),
}));
vi.mock("@/data/sqliteRepository", () => ({
  getLocalStore: async () => ({
    getSetting: async (key: string) => phone.settings.get(key) ?? null,
    setSetting: async (key: string, value: string) => void phone.settings.set(key, value),
  }),
}));
vi.mock("@/sync/client", () => ({
  getSupabase: () => ({
    auth: { getSession: async () => ({ data: { session: phone.userId ? { user: { id: phone.userId } } : null } }) },
    rpc: async (name: string, args: { device_locale: string }) => {
      phone.calls.push(`${name} ${args.device_locale}`);
      return { error: null };
    },
    from: () => ({
      delete: () => ({
        eq: async (_column: string, token: string) => {
          phone.calls.push(`delete ${token}`);
          return { error: phone.deleteError };
        },
      }),
    }),
  }),
}));

beforeEach(() => {
  phone.platform.OS = "android";
  phone.constants.expoConfig = {
    extra: { eas: { projectId: "project" } },
    android: { googleServicesFile: "./google-services.json" },
  };
  phone.settings.clear();
  phone.permission = { granted: true, canAskAgain: true };
  phone.userId = "user-1";
  phone.calls = [];
  phone.deleteError = null;
});

describe("partner notifications on this phone", () => {
  it("is unsupported on web and unconfigured without an EAS project or Firebase file", async () => {
    phone.platform.OS = "web";
    expect(await getPushStatus()).toBe("unsupported");
    phone.platform.OS = "android";
    phone.constants.expoConfig = { extra: { eas: { projectId: "project" } } };
    expect(await getPushStatus()).toBe("unconfigured");
    phone.constants.expoConfig = {};
    expect(await enablePush("en")).toBe("unconfigured");
    expect(phone.calls).toEqual([]);
  });

  it("turns on after a channel and permission, and off again", async () => {
    expect(await getPushStatus()).toBe("off");
    expect(await enablePush("ko")).toBe("on");
    expect(phone.calls).toEqual(["channel", "register_push_token ko"]);
    expect(await getPushStatus()).toBe("on");
    await disablePush();
    expect(phone.calls).toContain("delete token");
    expect(await getPushStatus()).toBe("off");
  });

  it("reports a refusal and registers nothing", async () => {
    phone.permission = { granted: false, canAskAgain: false };
    expect(await enablePush("en")).toBe("denied");
    expect(await getPushStatus()).toBe("denied");
    expect(phone.calls).toEqual(["channel"]);
  });

  it("is off for a second account until that account turns it on", async () => {
    await enablePush("en");
    phone.userId = "user-2";
    expect(await getPushStatus()).toBe("off");
  });

  it("drops the native token when the server cannot be told, as after a lost session", async () => {
    await enablePush("en");
    phone.deleteError = new Error("permission denied");
    await disablePush();
    expect(phone.calls).toContain("unregister");
    expect(await getPushStatus()).toBe("off");
  });
});

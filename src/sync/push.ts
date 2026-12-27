import Constants from "expo-constants";
import { Platform } from "react-native";

import { getLocalStore } from "@/data/sqliteRepository";
import { getSupabase } from "@/sync/client";

/**
 * - `unsupported`: this platform has no push (web).
 * - `unconfigured`: this build has no EAS project id or Firebase file, so no token can exist.
 * - `denied`: the person refused in the system dialog; only system settings can change it.
 */
export type PushStatus = "unsupported" | "unconfigured" | "off" | "on" | "denied";

/** What this phone registered, and for whom. A later account on the same phone starts from "off". */
type Registration = { token: string; userId: string };
const SETTING = "pushRegistration";

// Loaded on demand, so web and builds without push never touch the native module.
const loadNotifications = () => import("expo-notifications");

function projectId(): string | null {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId ?? null;
}

function unavailable(): "unsupported" | "unconfigured" | null {
  if (Platform.OS !== "android" && Platform.OS !== "ios") return "unsupported";
  const hasFirebase = Platform.OS !== "android" || Boolean(Constants.expoConfig?.android?.googleServicesFile);
  return projectId() && hasFirebase ? null : "unconfigured";
}

async function readRegistration(): Promise<Registration | null> {
  const stored = await (await getLocalStore()).getSetting(SETTING);
  return stored ? (JSON.parse(stored) as Registration) : null;
}

async function currentUserId(): Promise<string | null> {
  return (await getSupabase().auth.getSession()).data.session?.user.id ?? null;
}

export async function getPushStatus(): Promise<PushStatus> {
  const blocked = unavailable();
  if (blocked) return blocked;
  const permission = await (await loadNotifications()).getPermissionsAsync();
  if (!permission.granted && !permission.canAskAgain) return "denied";
  const registration = await readRegistration();
  return permission.granted && registration && registration.userId === (await currentUserId()) ? "on" : "off";
}

/** Ask for permission and register this phone. Returns where that ended up. */
export async function enablePush(locale: "en" | "ko"): Promise<PushStatus> {
  const blocked = unavailable();
  if (blocked) return blocked;
  const userId = await currentUserId();
  if (!userId) throw new Error("signed-out");

  const notifications = await loadNotifications();
  if (Platform.OS === "android") {
    // Android 13 shows the permission dialog only once a channel exists.
    await notifications.setNotificationChannelAsync("default", {
      name: "Baby Log",
      importance: notifications.AndroidImportance.DEFAULT,
    });
  }
  const permission = await notifications.requestPermissionsAsync();
  if (!permission.granted) return permission.canAskAgain ? "off" : "denied";

  const { data: token } = await notifications.getExpoPushTokenAsync({ projectId: projectId()! });
  const { error } = await getSupabase().rpc("register_push_token", {
    device_token: token,
    device_platform: Platform.OS,
    device_locale: locale,
  });
  if (error) throw error;
  await (await getLocalStore()).setSetting(SETTING, JSON.stringify({ token, userId } satisfies Registration));
  return "on";
}

/** Stop pushes to this phone. Also runs at sign-out. Throws when neither way of stopping them worked. */
export async function disablePush(): Promise<void> {
  const registration = await readRegistration();
  if (!registration) return;
  const { error } = await getSupabase().from("push_tokens").delete().eq("token", registration.token);
  if (error) {
    // The session may already be gone. Dropping the native token makes the stored one undeliverable.
    await (await loadNotifications()).unregisterForNotificationsAsync();
  }
  await (await getLocalStore()).setSetting(SETTING, "");
}

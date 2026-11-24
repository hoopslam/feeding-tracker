import { Platform } from "react-native";

import type { ReminderPlan } from "@/care/reminders";

const CHANNEL = "care";
const VACCINE_PREFIX = "care:vaccine:";

export async function cancelVaccineReminders(): Promise<void> {
  if (Platform.OS === "web") return;
  const Notifications = await import("expo-notifications");
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((item) => item.identifier.startsWith(VACCINE_PREFIX))
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)),
  );
}

export async function syncLocalReminders(
  plans: readonly ReminderPlan[],
  enabled: boolean,
  bodyFor: (dueOn: string) => string,
): Promise<void> {
  if (Platform.OS === "web") return;
  const Notifications = await import("expo-notifications");
  ensureHandler(Notifications);
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: "Care",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((item) => item.identifier.startsWith("care:"))
      .map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier)),
  );
  if (!enabled) return;
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return;
  await Promise.all(
    plans.map((plan) =>
      Notifications.scheduleNotificationAsync({
        identifier: `care:${plan.id}`,
        content: {
          title: plan.title,
          body: bodyFor(plan.dueOn),
          data: { kind: "care" },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: plan.at,
          channelId: CHANNEL,
        },
      }),
    ),
  );
}

function ensureHandler(Notifications: typeof import("expo-notifications")): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

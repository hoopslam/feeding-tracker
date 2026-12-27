import { useCallback, useEffect, useState } from "react";
import { AppState, Linking } from "react-native";

import { useSettings, useT } from "@/state/settings";
import { disablePush, enablePush, getPushStatus } from "@/sync/push";
import { Button, Choice, Problem } from "@/ui/controls";
import { Section } from "@/ui/layout";
import { Muted } from "@/ui/text";
import { useSave } from "@/ui/useSave";

type Status = Awaited<ReturnType<typeof getPushStatus>>;

/** A notification when the other parent logs something. Hidden in builds that cannot send any. */
export function NotificationsSection() {
  const { locale } = useSettings();
  const t = useT();
  const [status, setStatus] = useState<Status | null>(null);
  const { save, saving, failed } = useSave();

  const refresh = useCallback(() => {
    getPushStatus()
      .then(setStatus)
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    refresh();
    // The permission may have been changed in the phone's settings.
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  if (status == null || status === "unsupported" || status === "unconfigured") return null;

  const set = async (next: "on" | "off") => {
    if (saving || next === status) return;
    await save(async () => {
      if (next === "on") await enablePush(locale);
      else await disablePush();
    });
    refresh();
  };

  return (
    <Section title={t("notifications")}>
      <Muted>{t(status === "denied" ? "notificationsDenied" : "notificationsHint")}</Muted>
      {status === "denied" ? (
        <Button label={t("openPhoneSettings")} onPress={() => void Linking.openSettings()} />
      ) : (
        <Choice
          label={t("notifications")}
          value={status}
          onChange={(next) => void set(next)}
          options={[
            { value: "off", label: t("off") },
            { value: "on", label: t("on") },
          ]}
        />
      )}
      <Problem text={failed ? t("notificationsFailed") : null} />
    </Section>
  );
}

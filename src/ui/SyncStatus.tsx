import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { syncStatusCopy } from "@/sync/status";
import { Muted } from "@/ui/ui";

export function SyncStatusLine() {
  const app = useApp();
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(app.locale, key, vars);
  const copy = syncStatusCopy(app.account.phase, app.account.lastSyncedAt, Date.now());
  const text =
    copy.key === "syncError"
      ? t("syncError", { message: app.account.message ?? "" })
      : copy.key === "syncedMinutes"
        ? t("syncedMinutes", { minutes: copy.minutes })
        : copy.key === "syncedHours"
          ? t("syncedHours", { hours: copy.hours })
          : copy.key === "syncedDays"
            ? t("syncedDays", { days: copy.days })
            : t(copy.key);
  return <Muted>{text}</Muted>;
}

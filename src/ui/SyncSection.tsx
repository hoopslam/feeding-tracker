import type { MessageKey } from "@/i18n";
import { useAccount } from "@/state/account";
import { useT } from "@/state/settings";
import { syncChipState, type SyncChipState } from "@/state/syncChip";
import { syncNow } from "@/sync/engine";
import { syncStatusCopy } from "@/sync/status";
import { Button, Problem } from "@/ui/controls";
import { Card } from "@/ui/layout";
import { Muted, Text } from "@/ui/text";
import { useMinute } from "@/ui/useNow";
import { useSave } from "@/ui/useSave";

const MEANING: Record<SyncChipState["kind"], MessageKey> = {
  local: "syncLocalDetail",
  waiting: "syncWaitingDetail",
  synced: "syncSyncedDetail",
  attention: "syncAttentionDetail",
};

/** The sync chip in full sentences, with a retry. */
export function SyncSection() {
  const account = useAccount();
  const t = useT();
  const status = syncStatusCopy(account.phase, account.lastSyncedAt, useMinute());
  const { save: sync, saving: syncing, failed } = useSave();
  return (
    <Card>
      <Text variant="heading" accessibilityLiveRegion="polite">
        {t(status.key, status)}
      </Text>
      <Muted>{t(MEANING[syncChipState(account).kind])}</Muted>
      {account.pending > 0 ? <Text variant="strong">{t("chipWaiting", { count: account.pending })}</Text> : null}
      {account.phase === "error" && account.message ? <Muted selectable>{account.message}</Muted> : null}
      <Problem text={failed ? t("syncFailed") : null} />
      {account.signedIn ? <Button label={t("syncNow")} busy={syncing} onPress={() => void sync(syncNow)} /> : null}
    </Card>
  );
}

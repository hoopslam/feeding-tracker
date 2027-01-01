import { useT } from "@/state/settings";
import { confirmAction } from "@/ui/confirm";

/** Asks before an entry is deleted, because there is no way back. */
export function useConfirmDelete(): () => Promise<boolean> {
  const t = useT();
  return () => confirmAction(t("deleteTitle"), t("deleteBody"), t("deleteEntry"), t("cancel"));
}

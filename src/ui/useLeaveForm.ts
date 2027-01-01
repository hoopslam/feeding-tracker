import { useCallback, useEffect } from "react";
import { BackHandler } from "react-native";

import { useT } from "@/state/settings";
import { confirmAction } from "@/ui/confirm";
import { useGoBack } from "@/ui/useGoBack";

/** Back from a form, by its arrow or the phone's own Back. Asks first when something would be lost. */
export function useLeaveForm(dirty: boolean): () => void {
  const t = useT();
  const goBack = useGoBack();
  const leave = useCallback(async () => {
    if (!dirty || (await confirmAction(t("discardTitle"), t("discardBody"), t("discard"), t("keepEditing")))) goBack();
  }, [dirty, t, goBack]);

  useEffect(() => {
    if (!dirty) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      void leave();
      return true;
    });
    return () => subscription.remove();
  }, [dirty, leave]);

  return () => void leave();
}

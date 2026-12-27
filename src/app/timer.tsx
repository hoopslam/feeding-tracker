import { useEffect } from "react";

import { runningSession } from "@/domain/session";
import { useLog } from "@/state/log";
import { useT } from "@/state/settings";
import { Body, NavBar, Screen } from "@/ui/layout";
import { SessionPanel } from "@/ui/SessionPanel";
import { useGoBack } from "@/ui/useGoBack";

export default function TimerScreen() {
  const session = runningSession(useLog());
  const goBack = useGoBack();
  const t = useT();
  const stopped = session == null;

  useEffect(() => {
    if (stopped) goBack();
  }, [stopped, goBack]);

  if (!session) return null;
  return (
    <Screen>
      <NavBar title={t("timer")} />
      <Body>
        <SessionPanel session={session} />
      </Body>
    </Screen>
  );
}

import { render } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { AccountProvider } from "@/state/account";
import { ActionsProvider } from "@/state/actions";
import { LogProvider, useLog, useLogStore, type LogStore } from "@/state/log";
import { PhotosProvider } from "@/state/photos";
import { SettingsProvider, useSettings } from "@/state/settings";

/** Renders a screen inside the app's providers once the log is open. */
export async function renderApp(screen: ReactNode) {
  let store: LogStore | null = null;
  function WhenReady() {
    const { ready } = useSettings();
    const { status } = useLog();
    const current = useLogStore();
    store = current;
    return ready && status === "ready" ? screen : null;
  }
  const view = await render(
    <SettingsProvider>
      <LogProvider>
        <AccountProvider>
          <ActionsProvider>
            <PhotosProvider>
              <WhenReady />
            </PhotosProvider>
          </ActionsProvider>
        </AccountProvider>
      </LogProvider>
    </SettingsProvider>,
  );
  if (!store) throw new Error("not rendered");
  return { ...view, store: store as LogStore };
}

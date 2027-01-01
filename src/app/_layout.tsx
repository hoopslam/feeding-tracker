import { Fredoka_600SemiBold } from "@expo-google-fonts/fredoka/600SemiBold";
import { Nunito_500Medium } from "@expo-google-fonts/nunito/500Medium";
import { Nunito_700Bold } from "@expo-google-fonts/nunito/700Bold";
import { Nunito_800ExtraBold } from "@expo-google-fonts/nunito/800ExtraBold";
import { useFonts } from "expo-font";
import * as Linking from "expo-linking";
import { usePathname, useRouter } from "expo-router";
import { Stack } from "expo-router/stack";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect } from "react";
import { Appearance, Platform, StyleSheet, View } from "react-native";

import { AccountProvider, useAccountActions } from "@/state/account";
import { ActionsProvider } from "@/state/actions";
import { LogProvider, useLog, useLogStore } from "@/state/log";
import { PhotosProvider } from "@/state/photos";
import { SettingsProvider, useSettings, useT } from "@/state/settings";
import { pendingInvite } from "@/sync/engine";
import { Button } from "@/ui/controls";
import { Body, Screen } from "@/ui/layout";
import { Overlay } from "@/ui/Overlay";
import { Muted, Text } from "@/ui/text";
import { useColors, useThemeChoice } from "@/ui/theme";

import "../global.css";

void SplashScreen.preventAutoHideAsync();

/** Screens that make sense before there is a log on this phone. */
const WITHOUT_LOG = ["/onboarding", "/join", "/sharing"];

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Fredoka_600SemiBold,
    Nunito_500Medium,
    Nunito_700Bold,
    Nunito_800ExtraBold,
  });
  // Without the font the app still works in the system one.
  if (!fontsLoaded && !fontError) return null;
  return (
    <SettingsProvider>
      <LogProvider>
        <AccountProvider>
          <ActionsProvider>
            <PhotosProvider>
              <App />
            </PhotosProvider>
          </ActionsProvider>
        </AccountProvider>
      </LogProvider>
    </SettingsProvider>
  );
}

function App() {
  const settings = useSettings();
  const { status } = useLog();
  const colors = useColors();
  const theme = useThemeChoice();
  const loading = !settings.ready || status === "loading";

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.bg);
    // The system date and time pickers follow the app's theme, not the phone's.
    if (Platform.OS !== "web") Appearance.setColorScheme(theme === "night" ? "dark" : "light");
  }, [colors.bg, theme]);

  useEffect(() => {
    if (!loading) void SplashScreen.hideAsync();
  }, [loading]);

  if (loading) return null;
  return (
    <View style={styles.fill}>
      <StatusBar style={theme === "night" ? "light" : "dark"} />
      {status === "failed" ? <OpenFailed /> : <Navigator />}
    </View>
  );
}

function OpenFailed() {
  const settings = useSettings();
  const store = useLogStore();
  const t = useT();
  const retry = async () => {
    await settings.reload();
    // Another failure leaves this screen up.
    await store.reload().catch(() => undefined);
  };
  return (
    <Screen>
      <Body>
        <Text variant="title" accessibilityRole="header">
          {t("openFailed")}
        </Text>
        <Muted>{t("openFailedHint")}</Muted>
        <Button kind="primary" label={t("tryAgain")} onPress={() => void retry()} />
      </Body>
    </Screen>
  );
}

function Navigator() {
  const { baby } = useLog();
  const path = usePathname();
  const router = useRouter();
  const hasLog = baby != null;
  useSignInLinks();

  useEffect(() => {
    if (!hasLog && !WITHOUT_LOG.includes(path)) router.replace("/onboarding");
    if (hasLog && path === "/onboarding") router.replace("/");
  }, [hasLog, path, router]);

  return (
    <>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="contrast" options={{ presentation: "fullScreenModal" }} />
      </Stack>
      <Overlay />
    </>
  );
}

/** Finishes signing in from the emailed link. `+native-intent` has already picked the screen. */
function useSignInLinks(): void {
  const { completeAuthLink } = useAccountActions();
  const router = useRouter();
  useEffect(() => {
    const open = async (url: string | null) => {
      // Someone who signed in to use an invite goes back to it.
      if ((await completeAuthLink(url)) && (await pendingInvite())) router.replace("/join");
    };
    void Linking.getInitialURL().then(open);
    const subscription = Linking.addEventListener("url", ({ url }) => void open(url));
    return () => subscription.remove();
  }, [completeAuthLink, router]);
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

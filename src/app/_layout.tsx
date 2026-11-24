import { useEffect, useRef } from "react";
import { View } from "react-native";
import { Stack } from "expo-router/stack";
import { usePathname, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from "@expo-google-fonts/plus-jakarta-sans";
import * as SystemUI from "expo-system-ui";
import * as Linking from "expo-linking";
import * as SplashScreen from "expo-splash-screen";
import { AppStateProvider, useApp } from "@/state/AppState";
import { authCallbackFromUrl } from "@/sync/authCallback";
import { inviteCodeFromUrl } from "@/sync/config";
import { useColors, useThemeMode } from "@/ui/theme";
import { TimerPill } from "@/ui/TimerPill";
import { Screen, Title, Muted } from "@/ui/ui";

import "../global.css";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsReady] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });
  if (!fontsReady) return null;
  return (
    <AppStateProvider>
      <RootNavigator />
    </AppStateProvider>
  );
}

function RootNavigator() {
  const { ready, error, baby, account, rememberInvite, completeAuthLink } = useApp();
  const colors = useColors();
  const mode = useThemeMode();
  const pathname = usePathname();
  const router = useRouter();
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.bg);
  }, [colors.bg]);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const apply = (url: string | null) => {
      if (authCallbackFromUrl(url)) {
        void completeAuthLink(url).then((ok) => {
          if (!ok && pathnameRef.current !== "/settings") router.push("/settings");
        });
        return;
      }
      const code = inviteCodeFromUrl(url);
      if (!code) return;
      void rememberInvite(code).then(() => {
        if (pathnameRef.current !== "/join") router.push("/join");
      });
    };
    void Linking.getInitialURL().then(apply);
    const subscription = Linking.addEventListener("url", (event) => apply(event.url));
    return () => subscription.remove();
  }, [ready, rememberInvite, completeAuthLink, router]);

  useEffect(() => {
    if (!ready || error) return;
    const openWithoutBaby = pathname === "/onboarding" || pathname === "/join" || pathname === "/settings" || pathname === "/sources";
    if (!baby && !openWithoutBaby && account.phase !== "syncing") router.replace("/onboarding");
    if (baby && pathname === "/onboarding") router.replace("/");
  }, [ready, error, baby, account.phase, pathname, router]);

  if (!ready) return null;
  if (error) {
    return (
      <Screen>
        <Title>Could not open the log</Title>
        <Muted>{error}</Muted>
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style={mode === "night" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="join" />
        <Stack.Screen name="baby" />
        <Stack.Screen name="sources" />
        <Stack.Screen name="contrast" options={{ presentation: "fullScreenModal", headerShown: false }} />
        <Stack.Screen name="timer" options={{ presentation: "modal" }} />
        <Stack.Screen name="bottle" options={{ presentation: "modal" }} />
        <Stack.Screen name="feed/pick" options={{ presentation: "modal" }} />
        <Stack.Screen name="diaper/pick" options={{ presentation: "modal" }} />
        <Stack.Screen name="feed/new" />
        <Stack.Screen name="feed/[id]" />
        <Stack.Screen name="diaper/[id]" />
        <Stack.Screen name="sleep/pick" options={{ presentation: "modal" }} />
        <Stack.Screen name="sleep/new" />
        <Stack.Screen name="sleep/[id]" />
        <Stack.Screen name="weight/new" />
        <Stack.Screen name="weight/[id]" />
      </Stack>
      <TimerPill />
    </View>
  );
}

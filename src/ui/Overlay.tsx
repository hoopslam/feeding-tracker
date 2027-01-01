import { usePathname, useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { runningSession, sessionElapsedMs, sessionStart, type Session } from "@/domain/session";
import { formatTimer } from "@/i18n/format";
import { useActions } from "@/state/actions";
import { useLog } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { IconButton } from "@/ui/controls";
import { StopIcon } from "@/ui/icons";
import { MAX_WIDTH } from "@/ui/layout";
import { SessionGlyph } from "@/ui/SessionGlyph";
import { TAB_BAR_HEIGHT } from "@/ui/tabs";
import { Text } from "@/ui/text";
import { ToastHost } from "@/ui/ToastHost";
import { radius, space, TOUCH, useColors } from "@/ui/theme";
import { useNow } from "@/ui/useNow";

/** Where the timer floats. Home has it in its folder, and a form has its own buttons at the bottom. */
const TIMER_TABS = ["/history", "/growth", "/care", "/settings"];

/** What floats over the screens: the message bar everywhere, and the running timer on the other tabs. */
export function Overlay() {
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const running = runningSession(useLog());
  if (path === "/contrast") return null;
  const onTimerTab = TIMER_TABS.includes(path);
  const bottom = insets.bottom + (path === "/" || onTimerTab ? TAB_BAR_HEIGHT : 0) + space.s;
  return (
    <View style={[styles.overlay, { bottom }]}>
      <View style={styles.column}>
        <ToastHost />
        {running && onTimerTab ? <TimerPill session={running} /> : null}
      </View>
    </View>
  );
}

function TimerPill({ session }: { session: Session }) {
  const router = useRouter();
  const actions = useActions();
  const colors = useColors();
  const t = useT();
  const { setHomeTab } = useSettings();
  const now = useNow();
  const start = sessionStart(session);
  const elapsed = formatTimer(sessionElapsedMs(session, now));
  return (
    <View style={[styles.pill, { backgroundColor: colors.pill, borderColor: colors.outline, shadowColor: colors.shadow }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t(start)}, ${elapsed}`}
        accessibilityHint={t("opensTimer")}
        onPress={() => {
          setHomeTab(session.kind);
          router.navigate("/");
        }}
        style={styles.open}
      >
        <SessionGlyph start={start} size={28} />
        <Text variant="heading" tone="onPill" tabular maxFontSizeMultiplier={1.5}>
          {elapsed}
        </Text>
      </Pressable>
      <IconButton label={t("stop")} onPress={() => void actions.stop(session)}>
        <StopIcon color={colors.onPill} />
      </IconButton>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { position: "absolute", left: 0, right: 0, alignItems: "center", pointerEvents: "box-none" },
  column: { width: "100%", maxWidth: MAX_WIDTH, pointerEvents: "box-none" },
  pill: {
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.round,
    borderWidth: 1,
    paddingLeft: space.m,
    paddingRight: space.xs,
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 6,
  },
  open: { minHeight: TOUCH, flexDirection: "row", alignItems: "center", gap: space.s },
});

import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";

import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { useColors } from "@/ui/theme";
import { Screen, Text } from "@/ui/ui";

const SOUNDS = [
  { id: "white", label: "sootheWhite", source: require("../../../assets/audio/white.m4a") },
  { id: "pink", label: "soothePink", source: require("../../../assets/audio/pink.m4a") },
  { id: "brown", label: "sootheBrown", source: require("../../../assets/audio/brown.m4a") },
  { id: "shush", label: "sootheShush", source: require("../../../assets/audio/shush.m4a") },
  { id: "heartbeat", label: "sootheHeart", source: require("../../../assets/audio/heartbeat.m4a") },
  { id: "rain", label: "sootheRain", source: require("../../../assets/audio/rain.m4a") },
  { id: "fan", label: "sootheFan", source: require("../../../assets/audio/fan.m4a") },
] as const;

type SoundId = (typeof SOUNDS)[number]["id"];

export default function CareScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const [sound, setSound] = useState<SoundId>("white");
  const player = useAudioPlayer(SOUNDS[0].source);
  const status = useAudioPlayerStatus(player);

  useEffect(() => {
    player.loop = true;
    void setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: "doNotMix",
      allowsRecording: false,
      shouldRouteThroughEarpiece: false,
    });
  }, [player]);

  const selected = SOUNDS.find((item) => item.id === sound) ?? SOUNDS[0];

  const showOnLockScreen = () => {
    player.setActiveForLockScreen(
      true,
      { title: t(selected.label), artist: t("sootheTitle") },
      { showSeekForward: false, showSeekBackward: false, showNextTrack: false, showPreviousTrack: false },
    );
  };

  const choose = (id: SoundId) => {
    const next = SOUNDS.find((item) => item.id === id);
    if (!next) return;
    const playing = status.playing;
    setSound(id);
    player.replace(next.source);
    player.loop = true;
    if (playing) {
      player.play();
      player.updateLockScreenMetadata({ title: t(next.label), artist: t("sootheTitle") });
    }
  };

  return (
    <Screen padBottom={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: colors.ink }]}>{t("sootheTitle")}</Text>
        {SOUNDS.map((item) => {
          const active = item.id === sound;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => choose(item.id)}
              style={[styles.sound, { backgroundColor: active ? colors.primary : colors.card, borderColor: colors.line }]}
            >
              <Text style={{ color: active ? colors.onPrimary : colors.ink, fontWeight: "800" }}>{t(item.label)}</Text>
            </Pressable>
          );
        })}
        <View style={styles.row}>
          <Pressable accessibilityRole="button" onPress={() => { showOnLockScreen(); player.play(); }} style={[styles.action, { backgroundColor: colors.primary }]}>
            <Text style={{ color: colors.onPrimary, fontWeight: "800" }}>{t("soothePlay")}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => player.pause()} style={[styles.action, { backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1 }]}>
            <Text style={{ color: colors.ink, fontWeight: "800" }}>{t("soothePause")}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              player.pause();
              void player.seekTo(0);
              player.clearLockScreenControls();
            }}
            style={[styles.action, { backgroundColor: colors.card, borderColor: colors.line, borderWidth: 1 }]}
          >
            <Text style={{ color: colors.ink, fontWeight: "800" }}>{t("sootheStop")}</Text>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push("/contrast")} style={[styles.cards, { backgroundColor: colors.ink }]}>
          <Text style={{ color: colors.bg, fontWeight: "800" }}>{t("sootheCards")}</Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 10, paddingBottom: 24 },
  title: { fontSize: 28, fontWeight: "800", marginBottom: 6 },
  sound: { minHeight: 48, borderRadius: 12, borderWidth: 1, justifyContent: "center", paddingHorizontal: 16 },
  row: { flexDirection: "row", gap: 8, marginTop: 8 },
  action: { flex: 1, minHeight: 52, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  cards: { minHeight: 56, borderRadius: 12, alignItems: "center", justifyContent: "center", marginTop: 8 },
});

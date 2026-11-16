import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useRouter } from "expo-router";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { Pause, Play, Square } from "lucide-react-native";

import { translate } from "@/i18n";
import { AUDIO, SOUNDS, type SoundId } from "@/soothe/sounds";
import { useApp } from "@/state/AppState";
import { CARD_KINDS, ContrastThumb } from "@/ui/ContrastCards";
import { useColors } from "@/ui/theme";
import { Screen, Text } from "@/ui/ui";

export default function CareScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const { width: screenWidth } = useWindowDimensions();
  const tile = Math.floor((screenWidth - 40 - 12) / 2);
  const soundSide = Math.floor((screenWidth - 40 - 30) / 4);
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const [sound, setSound] = useState<SoundId>("heartbeat");
  const player = useAudioPlayer(AUDIO.heartbeat);
  const status = useAudioPlayerStatus(player);

  useEffect(() => {
    player.loop = true;
    player.volume = 1;
    void setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: "doNotMixPersistent",
      allowsRecording: false,
      shouldRouteThroughEarpiece: false,
    });
  }, [player]);

  const selected = SOUNDS.find((item) => item.id === sound) ?? SOUNDS[0];

  const showOnLockScreen = (title: string) => {
    player.setActiveForLockScreen(
      true,
      { title, artist: t("sootheTitle") },
      { showSeekForward: false, showSeekBackward: false, showNextTrack: false, showPreviousTrack: false },
    );
  };

  const choose = (id: SoundId) => {
    const next = SOUNDS.find((item) => item.id === id);
    if (!next) return;
    const playing = status.playing;
    setSound(id);
    player.replace(AUDIO[next.asset]);
    player.loop = true;
    player.volume = 1;
    if (playing) {
      player.play();
      player.updateLockScreenMetadata({ title: t(next.label), artist: t("sootheTitle") });
    }
  };

  return (
    <Screen padBottom={false}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: colors.ink }]}>{t("sootheSounds")}</Text>
        <View style={styles.grid}>
          {SOUNDS.map((item) => {
            const active = item.id === sound;
            const Icon = item.Icon;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={t(item.label)}
                accessibilityState={{ selected: active }}
                onPress={() => choose(item.id)}
                style={[
                  styles.square,
                  { width: soundSide, height: soundSide, backgroundColor: active ? colors.primary : colors.card, borderColor: colors.line },
                ]}
              >
                <Icon color={active ? colors.onPrimary : colors.ink} size={28} strokeWidth={2} />
              </Pressable>
            );
          })}
        </View>
        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("soothePlay")}
            onPress={() => {
              player.volume = 1;
              player.loop = true;
              showOnLockScreen(t(selected.label));
              player.play();
            }}
            style={[styles.control, { backgroundColor: colors.ink }]}
          >
            <Play color={colors.bg} size={22} strokeWidth={2.4} fill={colors.bg} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("soothePause")}
            onPress={() => player.pause()}
            style={[styles.control, { backgroundColor: colors.ink }]}
          >
            <Pause color={colors.bg} size={22} strokeWidth={2.4} fill={colors.bg} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("sootheStop")}
            onPress={() => {
              player.pause();
              void player.seekTo(0);
              player.clearLockScreenControls();
            }}
            style={[styles.control, { backgroundColor: colors.ink }]}
          >
            <Square color={colors.bg} size={18} strokeWidth={2.4} fill={colors.bg} />
          </Pressable>
        </View>
        <Text style={[styles.title, { color: colors.ink, marginTop: 12 }]}>{t("sootheImages")}</Text>
        <View style={styles.imageGrid}>
          {CARD_KINDS.map((kind, index) => (
            <Pressable
              key={kind}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: "/contrast", params: { index: String(index) } })}
              style={[styles.imageCell, { width: tile, height: tile }]}
            >
              <ContrastThumb kind={kind} size={tile} />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 10, paddingBottom: 24 },
  title: { fontSize: 22, fontWeight: "800" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  square: { borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", gap: 16, marginTop: 4, justifyContent: "center" },
  control: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  imageGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  imageCell: { borderWidth: 1, borderColor: "black", overflow: "hidden" },
});

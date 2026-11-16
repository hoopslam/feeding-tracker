import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";

import { translate } from "@/i18n";
import { AUDIO, SOUNDS, type SoundId } from "@/soothe/sounds";
import { useApp } from "@/state/AppState";
import { CARD_KINDS, ContrastThumb, type CardKind } from "@/ui/ContrastCards";
import { useColors } from "@/ui/theme";
import { Screen, Text } from "@/ui/ui";

export default function CareScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const [sound, setSound] = useState<SoundId>("heartbeat");
  const player = useAudioPlayer(AUDIO.heartbeat);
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
    if (playing) {
      player.play();
      player.updateLockScreenMetadata({ title: t(next.label), artist: t("sootheTitle") });
    }
  };

  const top = CARD_KINDS.slice(0, 10);
  const bottom = CARD_KINDS.slice(10);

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
                style={[styles.square, { backgroundColor: active ? colors.primary : colors.card, borderColor: colors.line }]}
              >
                <Icon color={active ? colors.onPrimary : colors.ink} size={28} strokeWidth={2} />
              </Pressable>
            );
          })}
        </View>
        <View style={styles.row}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              showOnLockScreen(t(selected.label));
              player.play();
            }}
            style={[styles.action, { backgroundColor: colors.primary }]}
          >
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
        <Text style={[styles.title, { color: colors.ink, marginTop: 12 }]}>{t("sootheImages")}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbs}>
          <View>
            <ThumbRow kinds={top} onOpen={(index) => router.push({ pathname: "/contrast", params: { index: String(index) } })} />
            <ThumbRow kinds={bottom} onOpen={(index) => router.push({ pathname: "/contrast", params: { index: String(index + 10) } })} />
          </View>
        </ScrollView>
      </ScrollView>
    </Screen>
  );
}

function ThumbRow({ kinds, onOpen }: { kinds: readonly CardKind[]; onOpen: (index: number) => void }) {
  return (
    <View style={styles.thumbRow}>
      {kinds.map((kind, index) => (
        <Pressable key={kind} accessibilityRole="button" onPress={() => onOpen(index)} style={styles.thumb}>
          <ContrastThumb kind={kind} size={72} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 10, paddingBottom: 24 },
  title: { fontSize: 22, fontWeight: "800" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  square: { width: "22%", aspectRatio: 1, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", gap: 8, marginTop: 4 },
  action: { flex: 1, minHeight: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  thumbs: { paddingBottom: 8 },
  thumbRow: { flexDirection: "row", gap: 8, marginBottom: 8 },
  thumb: { borderWidth: 1, borderColor: "black" },
});

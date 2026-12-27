import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, type AudioPlayer } from "expo-audio";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";

import { AUDIO, SOUNDS, type SoundId } from "@/soothe/sounds";
import { useT } from "@/state/settings";
import { CARD_KINDS, ContrastThumb } from "@/ui/ContrastCards";
import { Button } from "@/ui/controls";
import { PauseIcon, PlayIcon } from "@/ui/icons";
import { Body, MAX_WIDTH, Screen, Section, TabHeader } from "@/ui/layout";
import { Text } from "@/ui/text";
import { radius, space, useColors } from "@/ui/theme";

export default function CareScreen() {
  const t = useT();
  return (
    <Screen inTabs>
      <TabHeader title={t("tabCare")} />
      <Body>
        <Section title={t("soothingSounds")}>
          <Sounds />
        </Section>
        <Section title={t("sensoryCards")}>
          <Cards />
        </Section>
      </Body>
    </Screen>
  );
}

/** One looping sound at a time. It keeps playing with the screen off, controlled from the lock screen. */
function Sounds() {
  const colors = useColors();
  const t = useT();
  const [selectedId, setSelectedId] = useState<SoundId>("heartbeat");
  const player = useAudioPlayer(AUDIO.heartbeat);
  const { playing } = useAudioPlayerStatus(player);
  const selected = SOUNDS.find((sound) => sound.id === selectedId) ?? SOUNDS[0];

  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: "doNotMixPersistent",
      allowsRecording: false,
      shouldRouteThroughEarpiece: false,
    })
      // The sound still plays, but may stop on silent or when the phone locks.
      .catch(() => undefined);
  }, []);

  const play = (sound: (typeof SOUNDS)[number]) => playLoop(player, t(sound.label), t("appName"));

  const choose = (sound: (typeof SOUNDS)[number]) => {
    setSelectedId(sound.id);
    player.replace(AUDIO[sound.id]);
    if (playing) play(sound);
  };

  return (
    <>
      <View accessibilityRole="radiogroup" accessibilityLabel={t("soothingSounds")} style={styles.sounds}>
        {SOUNDS.map((sound) => {
          const active = sound.id === selectedId;
          const tone = active ? "onAccent" : "text";
          return (
            <Pressable
              key={sound.id}
              accessibilityRole="radio"
              accessibilityLabel={t(sound.label)}
              accessibilityState={{ selected: active, checked: active }}
              onPress={() => choose(sound)}
              style={[
                styles.sound,
                { backgroundColor: active ? colors.feed : colors.surface, borderColor: active ? colors.feed : colors.border },
              ]}
            >
              <sound.Icon color={colors[tone]} size={26} />
              <Text variant="label" tone={tone} style={styles.soundName}>
                {t(sound.label)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Button
        label={t(playing ? "pause" : "play")}
        icon={(color) => (playing ? <PauseIcon color={color} size={20} /> : <PlayIcon color={color} size={20} />)}
        onPress={() => (playing ? player.pause() : play(selected))}
      />
    </>
  );
}

function playLoop(player: AudioPlayer, title: string, artist: string): void {
  player.loop = true;
  player.setActiveForLockScreen(
    true,
    { title, artist },
    { showSeekForward: false, showSeekBackward: false, showNextTrack: false, showPreviousTrack: false },
  );
  player.play();
}

function Cards() {
  const router = useRouter();
  const colors = useColors();
  const t = useT();
  const { width } = useWindowDimensions();
  // Two columns, less the one-pixel border on each side of a card.
  const size = Math.floor((Math.min(width, MAX_WIDTH) - space.xl * 2 - space.m) / 2) - 2;
  return (
    <View style={styles.cards}>
      {CARD_KINDS.map((kind, index) => (
        <Pressable
          key={kind}
          accessibilityRole="button"
          accessibilityLabel={t("cardNumber", { number: index + 1 })}
          onPress={() => router.push(`/contrast?index=${index}`)}
          style={[styles.card, { borderColor: colors.outline }]}
        >
          <ContrastThumb kind={kind} size={size} />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  sounds: { flexDirection: "row", flexWrap: "wrap", gap: space.s },
  sound: {
    flexGrow: 1,
    flexBasis: "30%",
    minHeight: 88,
    borderRadius: radius.card,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
    padding: space.xs,
  },
  soundName: { textAlign: "center" },
  cards: { flexDirection: "row", flexWrap: "wrap", gap: space.m },
  card: { borderWidth: 1, borderRadius: radius.control, overflow: "hidden" },
});

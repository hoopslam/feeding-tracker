import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, type AudioPlayer } from "expo-audio";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";

import { AUDIO, SOUNDS, type SoundId } from "@/soothe/sounds";
import { useT } from "@/state/settings";
import { CARD_KINDS, ContrastThumb } from "@/ui/ContrastCards";
import { Button } from "@/ui/controls";
import { PlayIcon, StopIcon } from "@/ui/icons";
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

/**
 * One looping sound at a time, started and stopped with one tap. It keeps playing with the screen off,
 * controlled from the lock screen. What shows as playing is the player's own state, so a pause there shows here.
 */
function Sounds() {
  const colors = useColors();
  const t = useT();
  const [selectedId, setSelectedId] = useState<SoundId>("heartbeat");
  const player = useAudioPlayer(AUDIO.heartbeat);
  const { playing } = useAudioPlayerStatus(player);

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

  const start = (id: SoundId) => {
    const sound = SOUNDS.find((each) => each.id === id) ?? SOUNDS[0];
    if (id !== selectedId) player.replace(AUDIO[id]);
    setSelectedId(id);
    playLoop(player, t(sound.label), t("appName"));
  };
  const stop = () => {
    player.pause();
    player.clearLockScreenControls();
    // Only matters for where the next play begins.
    player.seekTo(0).catch(() => undefined);
  };

  return (
    <>
      <View style={styles.sounds}>
        {SOUNDS.map((sound) => {
          const active = playing && sound.id === selectedId;
          const tone = active ? "onAccent" : "text";
          return (
            <Pressable
              key={sound.id}
              accessibilityRole="button"
              accessibilityLabel={t(sound.label)}
              accessibilityState={{ selected: active }}
              onPress={() => (active ? stop() : start(sound.id))}
              style={[
                styles.sound,
                { backgroundColor: active ? colors.feed : colors.surface, borderColor: active ? colors.feedLip : colors.border },
              ]}
            >
              <sound.Icon color={colors[tone]} size={26} />
              <Text
                variant="label"
                tone={tone}
                numberOfLines={2}
                adjustsFontSizeToFit
                maxFontSizeMultiplier={1.3}
                style={styles.soundName}
              >
                {t(sound.label)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Button
        label={t(playing ? "stop" : "play")}
        icon={(color) => (playing ? <StopIcon color={color} /> : <PlayIcon color={color} size={20} />)}
        onPress={() => (playing ? stop() : start(selectedId))}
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
    // Four to a row, less the three gaps between them.
    flexGrow: 1,
    flexBasis: "22%",
    minHeight: 88,
    borderRadius: radius.card,
    borderWidth: 2,
    borderBottomWidth: 5,
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
    paddingHorizontal: 2,
    paddingVertical: space.xs,
  },
  // "Heartbeat" fits on one line of a 360 dp wide phone at this size.
  soundName: { textAlign: "center", fontSize: 12, lineHeight: 16 },
  cards: { flexDirection: "row", flexWrap: "wrap", gap: space.m },
  card: { borderWidth: 1, borderRadius: radius.card, overflow: "hidden" },
});

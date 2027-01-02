import { StyleSheet, View } from "react-native";

import { MOODS, photoFor, type Mood } from "@/domain/mood";
import type { MessageKey } from "@/i18n";
import { useActions } from "@/state/actions";
import { usePhotos } from "@/state/photos";
import { useT } from "@/state/settings";
import { BabyPicture } from "@/ui/BabyPicture";
import { Button } from "@/ui/controls";
import { Body, Card, NavBar, Screen } from "@/ui/layout";
import { Muted, Text } from "@/ui/text";
import { space } from "@/ui/theme";

const COPY: Record<Mood, { title: MessageKey; hint: MessageKey }> = {
  happy: { title: "moodHappy", hint: "moodHappyHint" },
  feeding: { title: "moodFeeding", hint: "moodFeedingHint" },
  sleeping: { title: "moodSleeping", hint: "moodSleepingHint" },
  tummy: { title: "moodTummy", hint: "moodTummyHint" },
};

/** A photo for each thing the baby does. Each card shows what Home would show. */
export default function PhotosScreen() {
  const { photos, pick, remove } = usePhotos();
  const { attempt } = useActions();
  const t = useT();
  return (
    <Screen>
      <NavBar title={t("babyPhotos")} />
      <Body>
        <Muted>{t("babyPhotosHint")}</Muted>
        {MOODS.map((mood) => {
          const title = t(COPY[mood].title);
          const label = t(photos[mood] ? "changePhoto" : "choosePhoto");
          return (
            <Card key={mood} style={styles.card}>
              <BabyPicture uri={photoFor(photos, mood)} mood={mood} size={96} />
              <View style={styles.words}>
                <Text variant="heading">{title}</Text>
                <Muted>{t(COPY[mood].hint)}</Muted>
                <View style={styles.buttons}>
                  <Button small label={label} hint={title} onPress={() => void attempt(() => pick(mood))} />
                  {photos[mood] ? (
                    <Button small kind="danger" label={t("removePhoto")} hint={title} onPress={() => void attempt(() => remove(mood))} />
                  ) : null}
                </View>
              </View>
            </Card>
          );
        })}
        <Muted>{t("photosStay")}</Muted>
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center" },
  words: { flex: 1, gap: space.xs },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: space.s, marginTop: space.xs },
});

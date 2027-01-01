import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { moodFor, photoFor } from "@/domain/mood";
import type { Session } from "@/domain/session";
import { usePhotos } from "@/state/photos";
import { useT } from "@/state/settings";
import { FramedPicture } from "@/ui/BabyPicture";
import { SyncChip } from "@/ui/SyncChip";
import { Text } from "@/ui/text";
import { space } from "@/ui/theme";

const PICTURE = 108;

/** Who this log is about, with a picture that follows what the baby is doing. */
export function HomeHeader({ name, age, running }: { name: string; age: string; running: Session | null }) {
  const router = useRouter();
  const t = useT();
  const { photos } = usePhotos();
  const mood = moodFor(running);
  return (
    <View style={styles.header}>
      <View style={styles.words}>
        <Text variant="hero" accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>
          {name}
        </Text>
        <View style={styles.line}>
          <Text variant="strong" tone="textMuted">
            {age}
          </Text>
          <SyncChip />
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("babyPhotos")}
        onPress={() => router.push("/photos")}
        style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
      >
        <FramedPicture uri={photoFor(photos, mood)} mood={mood} size={PICTURE} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.m,
    paddingLeft: space.xl,
    paddingRight: space.l,
    paddingTop: space.s,
    paddingBottom: space.m,
  },
  words: { flex: 1 },
  line: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.m },
});

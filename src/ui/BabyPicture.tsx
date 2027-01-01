import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import Svg, { Circle, G, Path } from "react-native-svg";

import type { Mood } from "@/domain/mood";
import { BabyCharacter } from "@/ui/BabyCharacter";
import { radius, useColors, useThemeChoice } from "@/ui/theme";
import { useLoop } from "@/ui/useLoop";

const PETALS = 12;
const STAR = "M0 -4L1.2 -1.2L4 0L1.2 1.2L0 4L-1.2 1.2L-4 0L-1.2 -1.2Z";

/** A photo, or the drawn baby when there is none or its file is gone. */
export function BabyPicture({ uri, mood, size }: { uri: string | null; mood: Mood; size: number }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (!uri || uri === broken) return <BabyCharacter mood={mood} size={size} />;
  return (
    <Image
      testID="photo"
      source={{ uri }}
      resizeMethod="resize"
      onError={() => setBroken(uri)}
      style={{ width: size, height: size, borderRadius: radius.round }}
    />
  );
}

/** The picture in the sun by day, and in the moon by night. */
export function FramedPicture({ uri, mood, size }: { uri: string | null; mood: Mood; size: number }) {
  const day = useThemeChoice() === "day";
  return (
    <View style={[styles.frame, { width: size, height: size }]}>
      {day ? <Sun /> : <Moon />}
      <BabyPicture uri={uri} mood={mood} size={Math.round(size * 0.78)} />
    </View>
  );
}

function Sun() {
  const colors = useColors();
  const turn = useLoop(40_000);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.get() * 360}deg` }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, spin]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        {Array.from({ length: PETALS }, (_, index) => (
          <Circle key={index} cx={50} cy={9.5} r={9} fill={colors.orbShade} transform={`rotate(${(index * 360) / PETALS} 50 50)`} />
        ))}
        <Circle cx={50} cy={50} r={44} fill={colors.orb} />
      </Svg>
    </Animated.View>
  );
}

function Moon() {
  const colors = useColors();
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
      <Circle cx={50} cy={50} r={50} fill={colors.orb} opacity={0.16} />
      <Circle cx={50} cy={50} r={45} fill={colors.orb} />
      <G fill={colors.orbShade}>
        <Circle cx={14} cy={36} r={4} />
        <Circle cx={18} cy={71} r={6} />
        <Circle cx={86} cy={66} r={5} />
        <Circle cx={60} cy={92} r={4} />
      </G>
      <Path d={STAR} fill={colors.orb} transform="translate(95 9) scale(1.1)" />
      <Path d={STAR} fill={colors.orb} transform="translate(5 12) scale(0.8)" />
    </Svg>
  );
}

const styles = StyleSheet.create({ frame: { alignItems: "center", justifyContent: "center" } });

import type { ReactNode } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import Animated, { interpolate, useAnimatedStyle, type AnimatedStyle } from "react-native-reanimated";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

import type { Mood } from "@/domain/mood";
import { radius, sticker } from "@/ui/theme";
import { useLoop } from "@/ui/useLoop";

const HEART = "M0 3.2C-5.5 -0.6 -3.6 -5 -0.9 -4.2C-0.3 -4 0 -3.4 0 -3C0 -3.4 0.3 -4 0.9 -4.2C3.6 -5 5.5 -0.6 0 3.2Z";
const STAR = "M0 -4L1.2 -1.2L4 0L1.2 1.2L0 4L-1.2 1.2L-4 0L-1.2 -1.2Z";
const Z = "M-3 -3H3L-3 3H3";

const SKY: Record<Mood, string> = {
  happy: sticker.happySky,
  feeding: sticker.feedingSky,
  sleeping: sticker.sleepingSky,
  tummy: sticker.tummySky,
};

/** The baby that shows until the parents add photos. Every drawing is on a 100 by 100 grid. */
export function BabyCharacter({ mood, size }: { mood: Mood; size: number }) {
  return (
    <View style={[styles.frame, { width: size, height: size, backgroundColor: SKY[mood] }]}>
      {mood === "happy" ? <Happy /> : mood === "feeding" ? <Feeding /> : mood === "tummy" ? <OnTummy /> : <Sleeping />}
    </View>
  );
}

/** One part of a drawing, over the whole picture, so that it can move on its own. */
function Part({ origin = "50% 50%", style, children }: { origin?: string; style?: AnimatedStyle<ViewStyle>; children: ReactNode }) {
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: origin }, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100">
        {children}
      </Svg>
    </Animated.View>
  );
}

function Happy() {
  const sway = useLoop(1500, true);
  const wave = useLoop(420, true);
  const blink = useLoop(3600);
  const twinkle = useLoop(1100, true);
  const head = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(sway.get(), [0, 1], [0, -1.5]) }, { rotate: `${interpolate(sway.get(), [0, 1], [-4, 4])}deg` }],
  }));
  const arm = useAnimatedStyle(() => ({ transform: [{ rotate: `${interpolate(wave.get(), [0, 1], [-10, 14])}deg` }] }));
  const eyes = useAnimatedStyle(() => ({ transform: [{ scaleY: interpolate(blink.get(), [0, 0.93, 0.965, 1], [1, 1, 0.1, 1]) }] }));
  const sparkle = useAnimatedStyle(() => ({ opacity: interpolate(twinkle.get(), [0, 1], [0.45, 1]) }));
  return (
    <>
      <Part style={sparkle}>
        <Path d={HEART} fill={sticker.heart} transform="translate(14 30) scale(1.3)" />
        <Path d={STAR} fill={sticker.white} transform="translate(85 24) scale(1.3)" />
        <Path d={STAR} fill={sticker.white} transform="translate(26 13)" />
      </Part>
      <Part origin="76% 96%" style={arm}>
        <Path d="M74 97L85 77" stroke={sticker.suit} strokeWidth={11} strokeLinecap="round" />
        <Circle cx={87} cy={73} r={6} fill={sticker.skin} />
      </Part>
      <Part>
        <Body />
      </Part>
      <Animated.View style={[StyleSheet.absoluteFill, styles.neck, head]}>
        <Part>
          <Head />
          <Hair />
          <Path d="M42 64Q50 76 58 64Q50 66.5 42 64Z" fill={sticker.mouth} stroke={sticker.mouth} strokeWidth={2} strokeLinejoin="round" />
          <Path d="M47 69.5Q50 67.5 53 69.5Q50 72 47 69.5Z" fill={sticker.tongue} />
        </Part>
        <Part origin="50% 54%" style={eyes}>
          <Eye x={37} />
          <Eye x={63} />
        </Part>
      </Animated.View>
    </>
  );
}

function Feeding() {
  const suck = useLoop(520, true);
  const sway = useLoop(1900, true);
  const rise = useLoop(2600);
  const head = useAnimatedStyle(() => ({ transform: [{ rotate: `${interpolate(sway.get(), [0, 1], [-2, 2])}deg` }] }));
  const cheeks = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(suck.get(), [0, 1], [0.97, 1.05]) }] }));
  const bottle = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(suck.get(), [0, 1], [0, 1.4]) }] }));
  const hearts = useAnimatedStyle(() => ({
    opacity: interpolate(rise.get(), [0, 0.2, 0.7, 1], [0, 1, 1, 0]),
    transform: [{ translateY: interpolate(rise.get(), [0, 1], [8, -8]) }],
  }));
  return (
    <>
      <Part style={hearts}>
        <Path d={HEART} fill={sticker.heart} transform="translate(13 30) scale(1.4)" />
        <Path d={HEART} fill={sticker.heart} transform="translate(86 22) scale(1.1)" />
      </Part>
      <Part>
        <Body />
      </Part>
      <Animated.View style={[StyleSheet.absoluteFill, styles.neck, head]}>
        <Part>
          <Head plain />
          <Hair />
          <Path
            d="M31 55Q37 48 43 55M57 55Q63 48 69 55"
            stroke={sticker.ink}
            strokeWidth={3}
            strokeLinecap="round"
            fill="none"
          />
        </Part>
        <Part origin="50% 64%" style={cheeks}>
          <Circle cx={29} cy={64} r={6.5} fill={sticker.cheek} />
          <Circle cx={71} cy={64} r={6.5} fill={sticker.cheek} />
        </Part>
      </Animated.View>
      <Part style={bottle}>
        <G transform="translate(50 67) rotate(-28)">
          <Ellipse cx={0} cy={0} rx={4} ry={4.5} fill={sticker.teat} />
          <Rect x={-7} y={3} width={14} height={5} rx={2} fill={sticker.teat} />
          <Rect x={-8.5} y={8} width={17} height={30} rx={5} fill={sticker.bottle} />
          <Rect x={-6.5} y={14} width={13} height={22} rx={3.5} fill={sticker.milk} />
          <Path d="M-8 18H-3M-8 23H-4M-8 28H-3" stroke={sticker.capShade} strokeWidth={1.3} strokeLinecap="round" />
        </G>
        <Circle cx={46} cy={87} r={6.5} fill={sticker.skin} stroke={sticker.skinShade} strokeWidth={1} />
        <Circle cx={71} cy={82} r={6.5} fill={sticker.skin} stroke={sticker.skinShade} strokeWidth={1} />
      </Part>
    </>
  );
}

function Sleeping() {
  const breath = useLoop(2200, true);
  const float = useLoop(3200);
  const twinkle = useLoop(1700, true);
  const head = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(breath.get(), [0, 1], [1, -0.8]) }, { rotate: "-6deg" }] }));
  const blanket = useAnimatedStyle(() => ({ transform: [{ scaleY: interpolate(breath.get(), [0, 1], [1, 1.09]) }] }));
  const stars = useAnimatedStyle(() => ({ opacity: interpolate(twinkle.get(), [0, 1], [0.4, 1]) }));
  const snore = useAnimatedStyle(() => ({
    opacity: interpolate(float.get(), [0, 0.2, 0.75, 1], [0, 1, 1, 0]),
    transform: [{ translateX: interpolate(float.get(), [0, 1], [-2, 3]) }, { translateY: interpolate(float.get(), [0, 1], [5, -6]) }],
  }));
  return (
    <>
      <Part>
        <Path d="M-4 52Q2 38 14 44Q24 34 32 48Q44 50 40 62H-4Z" fill={sticker.sleepingCloud} />
        <Path d="M66 60Q66 46 80 48Q88 38 104 48V66H66Z" fill={sticker.sleepingCloud} />
      </Part>
      <Part style={stars}>
        <Path d={STAR} fill={sticker.star} transform="translate(15 27) scale(1.2)" />
        <Path d={STAR} fill={sticker.star} transform="translate(33 11) scale(0.8)" />
      </Part>
      <Animated.View style={[StyleSheet.absoluteFill, styles.neck, head]}>
        <Part>
          <Head />
          <Path d="M20 48Q22 20 50 19Q72 18 84 40Q87 47 85 54Q80 44 76 46Q50 34 20 48Z" fill={sticker.cap} />
          <Path d="M20 47Q48 32 79 47" stroke={sticker.white} strokeWidth={8} strokeLinecap="round" fill="none" />
          <Circle cx={86} cy={57} r={6} fill={sticker.white} />
          <Path d={STAR} fill={sticker.star} transform="translate(46 28)" />
          <Path d={STAR} fill={sticker.star} transform="translate(64 29) scale(0.7)" />
          <Path
            d="M31 56Q37 62 43 56M57 56Q63 62 69 56"
            stroke={sticker.ink}
            strokeWidth={3}
            strokeLinecap="round"
            fill="none"
          />
          <Ellipse cx={50} cy={68} rx={3} ry={3.6} fill={sticker.mouth} />
        </Part>
      </Animated.View>
      <Part origin="50% 100%" style={blanket}>
        <Path d="M4 104V90Q16 78 28 84Q40 76 50 83Q61 76 73 84Q86 78 96 90V104Z" fill={sticker.blanket} />
        <Path d="M5 90Q16 79 28 85Q40 77 50 84Q61 77 73 85Q86 79 95 90" stroke={sticker.white} strokeWidth={3.5} strokeLinecap="round" fill="none" />
        <Circle cx={34} cy={95} r={2} fill={sticker.blanketShade} />
        <Circle cx={52} cy={93} r={2} fill={sticker.blanketShade} />
        <Circle cx={69} cy={95} r={2} fill={sticker.blanketShade} />
      </Part>
      <Part style={snore}>
        <G stroke={sticker.white} strokeLinecap="round" strokeLinejoin="round" fill="none">
          <Path d={Z} strokeWidth={1.8} transform="translate(76 25) scale(1.5)" />
          <Path d={Z} strokeWidth={1.8} transform="translate(65 13)" />
        </G>
      </Part>
    </>
  );
}

/** On a play mat with the head up, kicking one foot. */
function OnTummy() {
  const bob = useLoop(1300, true);
  const kick = useLoop(620, true);
  const blink = useLoop(3600);
  const twinkle = useLoop(1100, true);
  const head = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(bob.get(), [0, 1], [1, -2]) }, { rotate: `${interpolate(bob.get(), [0, 1], [-2, 3])}deg` }],
  }));
  const foot = useAnimatedStyle(() => ({ transform: [{ rotate: `${interpolate(kick.get(), [0, 1], [-7, 9])}deg` }] }));
  const eyes = useAnimatedStyle(() => ({ transform: [{ scaleY: interpolate(blink.get(), [0, 0.93, 0.965, 1], [1, 1, 0.1, 1]) }] }));
  const sparkle = useAnimatedStyle(() => ({ opacity: interpolate(twinkle.get(), [0, 1], [0.45, 1]) }));
  const small = "translate(3 7) scale(0.8)";
  return (
    <>
      <Part style={sparkle}>
        <Path d={HEART} fill={sticker.heart} transform="translate(84 28) scale(1.3)" />
        <Path d={STAR} fill={sticker.white} transform="translate(13 24) scale(1.2)" />
      </Part>
      <Part>
        <Ellipse cx={50} cy={96} rx={62} ry={17} fill={sticker.mat} />
        <Ellipse cx={50} cy={98} rx={52} ry={13} fill={sticker.matTop} />
      </Part>
      <Part origin="80% 78%" style={foot}>
        <Path d="M80 76Q92 74 89 57" stroke={sticker.suit} strokeWidth={10} strokeLinecap="round" fill="none" />
        <Ellipse cx={88} cy={53} rx={5.5} ry={6.5} fill={sticker.skin} />
      </Part>
      <Part>
        <Path d="M36 90V70Q50 58 66 62Q88 60 90 78Q91 90 80 90Z" fill={sticker.suit} />
        <Path d="M70 90Q69 80 79 77" stroke={sticker.suitShade} strokeWidth={3} strokeLinecap="round" fill="none" />
        <Path d="M30 76L20 88M52 78L60 89" stroke={sticker.suit} strokeWidth={10} strokeLinecap="round" />
        <Circle cx={17} cy={90} r={5.5} fill={sticker.skin} />
        <Circle cx={62} cy={91} r={5.5} fill={sticker.skin} />
      </Part>
      <Animated.View style={[StyleSheet.absoluteFill, styles.raised, head]}>
        <Part>
          <G transform={small}>
            <Head />
            <Hair />
            <Path d="M42 64Q50 76 58 64Q50 66.5 42 64Z" fill={sticker.mouth} stroke={sticker.mouth} strokeWidth={2} strokeLinejoin="round" />
          </G>
        </Part>
        <Part origin="43% 50%" style={eyes}>
          <G transform={small}>
            <Eye x={37} />
            <Eye x={63} />
          </G>
        </Part>
      </Animated.View>
    </>
  );
}

function Body() {
  return (
    <>
      <Path d="M20 106Q20 80 50 80Q80 80 80 106Z" fill={sticker.suit} />
      <Path d="M37 82Q50 93 63 82" stroke={sticker.suitShade} strokeWidth={3} strokeLinecap="round" fill="none" />
    </>
  );
}

/** `plain` leaves the cheeks out, for a drawing that moves them. */
function Head({ plain = false }: { plain?: boolean }) {
  return (
    <>
      <Circle cx={19} cy={57} r={7} fill={sticker.skin} />
      <Circle cx={81} cy={57} r={7} fill={sticker.skin} />
      <Circle cx={19} cy={57} r={3.5} fill={sticker.skinShade} />
      <Circle cx={81} cy={57} r={3.5} fill={sticker.skinShade} />
      <Path d="M50 24C70 24 81 38 81 55C81 73 68 82 50 82C32 82 19 73 19 55C19 38 30 24 50 24Z" fill={sticker.skin} />
      {plain ? null : (
        <>
          <Circle cx={29} cy={64} r={6} fill={sticker.cheek} />
          <Circle cx={71} cy={64} r={6} fill={sticker.cheek} />
        </>
      )}
      <Path d="M48 60Q50 61.5 52 60" stroke={sticker.skinShade} strokeWidth={2.2} strokeLinecap="round" fill="none" />
    </>
  );
}

function Hair() {
  return (
    <Path
      d="M50 27C44 22 44 13 51 13C57 13 57 20 52 20M38 30Q44 24 50 27Q57 24 63 30"
      stroke={sticker.hair}
      strokeWidth={3.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  );
}

function Eye({ x }: { x: number }) {
  return (
    <>
      <Ellipse cx={x} cy={54} rx={4.6} ry={5.8} fill={sticker.ink} />
      <Circle cx={x + 1.6} cy={51.6} r={1.9} fill={sticker.white} />
      <Circle cx={x - 1.6} cy={56.4} r={1} fill={sticker.white} />
    </>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: radius.round, overflow: "hidden" },
  // The head turns on the neck.
  neck: { transformOrigin: "50% 84%" },
  raised: { transformOrigin: "43% 74%" },
});

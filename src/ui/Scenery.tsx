import { StyleSheet, View } from "react-native";
import Svg, { Circle, G, Path } from "react-native-svg";

import { useColors, useThemeChoice } from "@/ui/theme";

const CLOUD = "M0 30Q-2 16 12 16Q16 2 32 6Q44 -4 54 10Q72 8 72 24Q74 30 68 30Z";
const STAR = "M0 -4L1.2 -1.2L4 0L1.2 1.2L0 4L-1.2 1.2L-4 0L-1.2 -1.2Z";

/** Clouds over the top of a screen, and hills along the bottom of a tab. Stars come out at night. */
export function Scenery({ hills }: { hills: boolean }) {
  const colors = useColors();
  const night = useThemeChoice() === "night";
  return (
    <View aria-hidden style={[StyleSheet.absoluteFill, styles.scene]}>
      <Svg width="100%" height={170} viewBox="0 0 375 170" preserveAspectRatio="xMidYMin slice">
        <G fill={colors.cloud}>
          <Path d={CLOUD} transform="translate(-22 62) scale(1.5)" />
          <Path d={CLOUD} transform="translate(150 14) scale(1.1)" />
          <Path d={CLOUD} transform="translate(292 104) scale(1.5)" />
        </G>
        {night ? (
          <G fill={colors.orb}>
            <Path d={STAR} opacity={0.8} transform="translate(126 20)" />
            <Path d={STAR} opacity={0.6} transform="translate(244 74) scale(0.9)" />
            <Circle cx={22} cy={24} r={1.4} opacity={0.7} />
            <Circle cx={182} cy={10} r={1.4} opacity={0.7} />
            <Circle cx={214} cy={98} r={1.4} opacity={0.5} />
            <Circle cx={352} cy={16} r={1.4} opacity={0.7} />
          </G>
        ) : null}
      </Svg>
      {hills ? (
        <Svg width="100%" height={130} viewBox="0 0 375 130" preserveAspectRatio="xMidYMax slice" style={styles.hills}>
          <Path d="M0 70Q70 10 160 52Q250 96 375 30V130H0Z" fill={colors.hill} />
          <Path d="M0 104Q110 62 210 98Q300 126 375 88V130H0Z" fill={colors.cloud} />
        </Svg>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { pointerEvents: "none" },
  hills: { position: "absolute", left: 0, right: 0, bottom: 0 },
});

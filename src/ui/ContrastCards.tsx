import { useEffect, useRef, useState } from "react";
import { AppState, FlatList, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { Pause, Play } from "lucide-react-native";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import Svg, { Circle, Ellipse, Line, Path, Rect } from "react-native-svg";

import { CloseIcon } from "@/ui/icons";

const INK = "black";
const PAPER = "white";
const SLIDE_MS = 15_000;
const AWAKE = "engaging-images";

export const CARD_KINDS = [
  "panda",
  "bear",
  "cat",
  "bunny",
  "owl",
  "penguin",
  "fox",
  "frog",
  "lion",
  "dino",
  "whale",
  "fish",
  "cloud",
  "castle",
  "waves",
  "tree",
  "sky",
  "mountain",
  "rainbow",
  "flower",
] as const;

export type CardKind = (typeof CARD_KINDS)[number];

const LOOPED: CardKind[] = [CARD_KINDS[CARD_KINDS.length - 1], ...CARD_KINDS, CARD_KINDS[0]];

export function ContrastThumb({ kind, size }: { kind: CardKind; size: number }) {
  return (
    <View style={{ width: size, height: size, backgroundColor: PAPER }}>
      <CardArt kind={kind} width={size} height={size} />
    </View>
  );
}

export function ContrastCards({
  initialIndex,
  onClose,
  closeLabel,
  playLabel,
  pauseLabel,
}: {
  initialIndex: number;
  onClose: () => void;
  closeLabel: string;
  playLabel: string;
  pauseLabel: string;
}) {
  const { width, height } = useWindowDimensions();
  const count = CARD_KINDS.length;
  const start = Math.min(Math.max(initialIndex, 0), count - 1);
  const list = useRef<FlatList<CardKind>>(null);
  const animate = useRef(false);
  const [page, setPage] = useState(start + 1);
  const [playing, setPlaying] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState === "active");

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => setForeground(next === "active"));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!foreground) {
      void deactivateKeepAwake(AWAKE);
      return;
    }
    void activateKeepAwakeAsync(AWAKE);
    return () => {
      void deactivateKeepAwake(AWAKE);
    };
  }, [foreground]);

  useEffect(() => {
    if (!playing || !foreground) return;
    const timer = setInterval(() => {
      setPage((current) => (current >= count ? count + 1 : current + 1));
    }, SLIDE_MS);
    return () => clearInterval(timer);
  }, [playing, foreground, page, count]);

  useEffect(() => {
    const animated = animate.current;
    animate.current = true;
    list.current?.scrollToIndex({ index: page, animated });
  }, [page]);

  const land = (raw: number) => {
    if (raw <= 0) {
      animate.current = false;
      setPage(count);
      return;
    }
    if (raw >= count + 1) {
      animate.current = false;
      setPage(1);
      return;
    }
    if (raw !== page) setPage(raw);
  };

  return (
    <View style={styles.fill}>
      <FlatList
        ref={list}
        data={LOOPED}
        horizontal
        pagingEnabled
        initialScrollIndex={start + 1}
        getItemLayout={(_data, itemIndex) => ({ length: width, offset: width * itemIndex, index: itemIndex })}
        keyExtractor={(_item, itemIndex) => String(itemIndex)}
        onMomentumScrollEnd={(event) => {
          if (width <= 0) return;
          land(Math.round(event.nativeEvent.contentOffset.x / width));
        }}
        renderItem={({ item }) => (
          <View style={{ width, height, backgroundColor: PAPER }}>
            <CardArt kind={item} width={width} height={height} />
          </View>
        )}
      />
      <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={styles.close}>
        <CloseIcon color={PAPER} size={22} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={playing ? pauseLabel : playLabel}
        onPress={() => setPlaying((value) => !value)}
        style={styles.play}
      >
        {playing ? <Pause color={PAPER} size={22} strokeWidth={2.4} fill={PAPER} /> : <Play color={PAPER} size={22} strokeWidth={2.4} fill={PAPER} />}
      </Pressable>
    </View>
  );
}

function CardArt({ kind, width, height }: { kind: CardKind; width: number; height: number }) {
  const side = Math.min(width, height) * 0.84;
  return (
    <View style={{ width, height, backgroundColor: PAPER, alignItems: "center", justifyContent: "center" }}>
      <Svg width={side} height={side} viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet">
        <Scene kind={kind} />
      </Svg>
    </View>
  );
}

function Scene({ kind }: { kind: CardKind }) {
  if (kind === "panda") {
    return (
      <>
        <Circle cx={58} cy={52} r={24} fill={INK} />
        <Circle cx={142} cy={52} r={24} fill={INK} />
        <Circle cx={100} cy={108} r={64} fill={PAPER} stroke={INK} strokeWidth={12} />
        <Ellipse cx={74} cy={100} rx={18} ry={22} fill={INK} />
        <Ellipse cx={126} cy={100} rx={18} ry={22} fill={INK} />
        <Circle cx={74} cy={98} r={7} fill={PAPER} />
        <Circle cx={126} cy={98} r={7} fill={PAPER} />
        <Ellipse cx={100} cy={124} rx={12} ry={8} fill={INK} />
        <Path d="M82 138 Q100 152 118 138" fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" />
      </>
    );
  }
  if (kind === "bear") {
    return (
      <>
        <Circle cx={52} cy={58} r={26} fill={INK} />
        <Circle cx={148} cy={58} r={26} fill={INK} />
        <Circle cx={100} cy={112} r={66} fill={INK} />
        <Ellipse cx={100} cy={128} rx={32} ry={24} fill={PAPER} />
        <Ellipse cx={100} cy={124} rx={10} ry={7} fill={INK} />
        <Circle cx={76} cy={100} r={7} fill={PAPER} />
        <Circle cx={124} cy={100} r={7} fill={PAPER} />
        <Path d="M84 142 Q100 154 116 142" fill="none" stroke={INK} strokeWidth={6} strokeLinecap="round" />
      </>
    );
  }
  if (kind === "cat") {
    return (
      <>
        <Path d="M48 92 L38 36 L78 70 Z" fill={INK} />
        <Path d="M152 92 L162 36 L122 70 Z" fill={INK} />
        <Circle cx={100} cy={116} r={62} fill={PAPER} stroke={INK} strokeWidth={12} />
        <Circle cx={76} cy={110} r={8} fill={INK} />
        <Circle cx={124} cy={110} r={8} fill={INK} />
        <Path d="M100 118 L92 132 L108 132 Z" fill={INK} />
        <Path d="M84 140 Q100 152 116 140" fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" />
        <Line x1={28} y1={118} x2={64} y2={124} stroke={INK} strokeWidth={6} strokeLinecap="round" />
        <Line x1={28} y1={136} x2={64} y2={134} stroke={INK} strokeWidth={6} strokeLinecap="round" />
        <Line x1={172} y1={118} x2={136} y2={124} stroke={INK} strokeWidth={6} strokeLinecap="round" />
        <Line x1={172} y1={136} x2={136} y2={134} stroke={INK} strokeWidth={6} strokeLinecap="round" />
      </>
    );
  }
  if (kind === "bunny") {
    return (
      <>
        <Ellipse cx={72} cy={58} rx={16} ry={40} fill={PAPER} stroke={INK} strokeWidth={12} />
        <Ellipse cx={128} cy={58} rx={16} ry={40} fill={PAPER} stroke={INK} strokeWidth={12} />
        <Circle cx={100} cy={124} r={58} fill={PAPER} stroke={INK} strokeWidth={12} />
        <Circle cx={78} cy={116} r={8} fill={INK} />
        <Circle cx={122} cy={116} r={8} fill={INK} />
        <Ellipse cx={100} cy={134} rx={8} ry={6} fill={INK} />
        <Path d="M86 146 Q100 158 114 146" fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" />
      </>
    );
  }
  if (kind === "owl") {
    return (
      <>
        <Path d="M58 70 L40 34 L78 58 Z" fill={INK} />
        <Path d="M142 70 L160 34 L122 58 Z" fill={INK} />
        <Ellipse cx={100} cy={116} rx={64} ry={70} fill={INK} />
        <Circle cx={74} cy={108} r={24} fill={PAPER} />
        <Circle cx={126} cy={108} r={24} fill={PAPER} />
        <Circle cx={74} cy={108} r={8} fill={INK} />
        <Circle cx={126} cy={108} r={8} fill={INK} />
        <Path d="M100 124 L88 142 L112 142 Z" fill={PAPER} />
      </>
    );
  }
  if (kind === "penguin") {
    return (
      <>
        <Ellipse cx={100} cy={112} rx={58} ry={70} fill={INK} />
        <Ellipse cx={100} cy={124} rx={34} ry={46} fill={PAPER} />
        <Circle cx={80} cy={96} r={8} fill={PAPER} />
        <Circle cx={120} cy={96} r={8} fill={PAPER} />
        <Circle cx={80} cy={96} r={3} fill={INK} />
        <Circle cx={120} cy={96} r={3} fill={INK} />
        <Path d="M92 112 L108 112 L100 126 Z" fill={INK} />
        <Ellipse cx={62} cy={168} rx={22} ry={10} fill={INK} />
        <Ellipse cx={138} cy={168} rx={22} ry={10} fill={INK} />
      </>
    );
  }
  if (kind === "fox") {
    return (
      <>
        <Path d="M46 108 L34 28 L86 72 Z" fill={INK} />
        <Path d="M154 108 L166 28 L114 72 Z" fill={INK} />
        <Path d="M40 150 Q100 48 160 150 Q100 188 40 150 Z" fill={INK} />
        <Path d="M70 150 Q100 118 130 150 Q100 176 70 150 Z" fill={PAPER} />
        <Circle cx={82} cy={112} r={6} fill={PAPER} />
        <Circle cx={118} cy={112} r={6} fill={PAPER} />
        <Ellipse cx={100} cy={132} rx={8} ry={5} fill={INK} />
      </>
    );
  }
  if (kind === "frog") {
    return (
      <>
        <Ellipse cx={100} cy={124} rx={72} ry={52} fill={INK} />
        <Circle cx={62} cy={78} r={26} fill={INK} />
        <Circle cx={138} cy={78} r={26} fill={INK} />
        <Circle cx={62} cy={78} r={12} fill={PAPER} />
        <Circle cx={138} cy={78} r={12} fill={PAPER} />
        <Circle cx={62} cy={78} r={5} fill={INK} />
        <Circle cx={138} cy={78} r={5} fill={INK} />
        <Path d="M78 136 Q100 156 122 136" fill="none" stroke={PAPER} strokeWidth={8} strokeLinecap="round" />
      </>
    );
  }
  if (kind === "lion") {
    return (
      <>
        <Circle cx={100} cy={108} r={78} fill={INK} />
        <Circle cx={100} cy={112} r={48} fill={PAPER} />
        <Circle cx={82} cy={106} r={6} fill={INK} />
        <Circle cx={118} cy={106} r={6} fill={INK} />
        <Ellipse cx={100} cy={120} rx={8} ry={6} fill={INK} />
        <Path d="M86 130 Q100 142 114 130" fill="none" stroke={INK} strokeWidth={7} strokeLinecap="round" />
      </>
    );
  }
  if (kind === "dino") {
    return (
      <>
        <Ellipse cx={108} cy={124} rx={62} ry={46} fill={INK} />
        <Circle cx={148} cy={86} r={32} fill={INK} />
        <Circle cx={158} cy={80} r={6} fill={PAPER} />
        <Path d="M132 64 L140 40 L152 66 Z" fill={INK} />
        <Path d="M70 150 L58 176" stroke={INK} strokeWidth={12} strokeLinecap="round" />
        <Path d="M96 156 L92 178" stroke={INK} strokeWidth={12} strokeLinecap="round" />
        <Path d="M46 118 Q28 100 40 84" fill="none" stroke={INK} strokeWidth={14} strokeLinecap="round" />
        <Path d="M128 112 Q146 124 136 136" fill="none" stroke={PAPER} strokeWidth={6} strokeLinecap="round" />
      </>
    );
  }
  if (kind === "whale") {
    return (
      <>
        <Ellipse cx={104} cy={112} rx={70} ry={42} fill={INK} />
        <Path d="M36 100 Q16 78 28 60 Q48 86 52 104 Z" fill={INK} />
        <Circle cx={142} cy={100} r={6} fill={PAPER} />
        <Path d="M128 118 Q142 128 154 116" fill="none" stroke={PAPER} strokeWidth={6} strokeLinecap="round" />
        <Path d="M118 62 Q124 36 136 58" fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" />
        <Circle cx={128} cy={30} r={6} fill={INK} />
      </>
    );
  }
  if (kind === "fish") {
    return (
      <>
        <Ellipse cx={96} cy={104} rx={58} ry={40} fill={INK} />
        <Path d="M150 104 L186 70 L186 138 Z" fill={INK} />
        <Circle cx={74} cy={96} r={8} fill={PAPER} />
        <Circle cx={74} cy={96} r={3} fill={INK} />
        <Path d="M58 112 Q74 124 92 112" fill="none" stroke={PAPER} strokeWidth={6} strokeLinecap="round" />
        <Path d="M96 64 Q110 48 118 70" fill={INK} />
      </>
    );
  }
  if (kind === "cloud") {
    return (
      <>
        <Circle cx={78} cy={112} r={32} fill={INK} />
        <Circle cx={118} cy={100} r={40} fill={INK} />
        <Circle cx={150} cy={118} r={26} fill={INK} />
        <Rect x={58} y={112} width={112} height={36} fill={INK} />
        <Circle cx={104} cy={108} r={5} fill={PAPER} />
        <Circle cx={128} cy={108} r={5} fill={PAPER} />
        <Path d="M108 122 Q118 132 130 122" fill="none" stroke={PAPER} strokeWidth={6} strokeLinecap="round" />
      </>
    );
  }
  if (kind === "castle") {
    return (
      <>
        <Rect x={36} y={78} width={36} height={84} fill={INK} />
        <Rect x={82} y={48} width={36} height={114} fill={INK} />
        <Rect x={128} y={78} width={36} height={84} fill={INK} />
        <Rect x={36} y={66} width={12} height={16} fill={INK} />
        <Rect x={60} y={66} width={12} height={16} fill={INK} />
        <Rect x={82} y={36} width={12} height={16} fill={INK} />
        <Rect x={106} y={36} width={12} height={16} fill={INK} />
        <Rect x={128} y={66} width={12} height={16} fill={INK} />
        <Rect x={152} y={66} width={12} height={16} fill={INK} />
        <Rect x={90} y={112} width={20} height={50} fill={PAPER} />
        <Rect x={46} y={96} width={16} height={16} fill={PAPER} />
        <Rect x={138} y={96} width={16} height={16} fill={PAPER} />
      </>
    );
  }
  if (kind === "waves") {
    return (
      <>
        <Path d="M24 70 Q52 46 80 70 T136 70 T192 70" fill="none" stroke={INK} strokeWidth={16} strokeLinecap="round" />
        <Path d="M24 108 Q52 84 80 108 T136 108 T192 108" fill="none" stroke={INK} strokeWidth={16} strokeLinecap="round" />
        <Path d="M24 146 Q52 122 80 146 T136 146 T192 146" fill="none" stroke={INK} strokeWidth={16} strokeLinecap="round" />
      </>
    );
  }
  if (kind === "tree") {
    return (
      <>
        <Rect x={88} y={118} width={24} height={52} fill={INK} />
        <Circle cx={100} cy={86} r={52} fill={INK} />
        <Circle cx={86} cy={78} r={5} fill={PAPER} />
        <Circle cx={110} cy={78} r={5} fill={PAPER} />
        <Path d="M90 92 Q100 102 110 92" fill="none" stroke={PAPER} strokeWidth={6} strokeLinecap="round" />
      </>
    );
  }
  if (kind === "sky") {
    return (
      <>
        <Circle cx={64} cy={78} r={28} fill={INK} />
        <Line x1={64} y1={36} x2={64} y2={46} stroke={INK} strokeWidth={8} strokeLinecap="round" />
        <Line x1={64} y1={110} x2={64} y2={120} stroke={INK} strokeWidth={8} strokeLinecap="round" />
        <Line x1={22} y1={78} x2={32} y2={78} stroke={INK} strokeWidth={8} strokeLinecap="round" />
        <Line x1={96} y1={78} x2={106} y2={78} stroke={INK} strokeWidth={8} strokeLinecap="round" />
        <Path d="M128 96 A28 28 0 1 1 156 52 A20 20 0 1 0 128 96 Z" fill={INK} />
        <Path d="M150 130 L158 150 L178 150 L162 162 L168 182 L150 170 L132 182 L138 162 L122 150 L142 150 Z" fill={INK} />
      </>
    );
  }
  if (kind === "mountain") {
    return (
      <>
        <Path d="M16 168 L78 48 L140 168 Z" fill={INK} />
        <Path d="M70 168 L124 72 L184 168 Z" fill={INK} />
        <Path d="M62 78 L78 48 L94 78 Z" fill={PAPER} />
        <Path d="M112 96 L124 72 L136 96 Z" fill={PAPER} />
      </>
    );
  }
  if (kind === "rainbow") {
    return (
      <>
        <Path d="M28 150 A72 72 0 0 1 172 150" fill="none" stroke={INK} strokeWidth={18} strokeLinecap="round" />
        <Path d="M52 150 A48 48 0 0 1 148 150" fill="none" stroke={INK} strokeWidth={18} strokeLinecap="round" />
        <Path d="M76 150 A24 24 0 0 1 124 150" fill="none" stroke={INK} strokeWidth={16} strokeLinecap="round" />
      </>
    );
  }
  return (
    <>
      <Circle cx={100} cy={78} r={22} fill={INK} />
      <Circle cx={100} cy={46} r={16} fill={INK} />
      <Circle cx={132} cy={64} r={16} fill={INK} />
      <Circle cx={124} cy={100} r={16} fill={INK} />
      <Circle cx={76} cy={100} r={16} fill={INK} />
      <Circle cx={68} cy={64} r={16} fill={INK} />
      <Circle cx={100} cy={78} r={10} fill={PAPER} />
      <Rect x={92} y={108} width={16} height={58} fill={INK} />
      <Path d="M108 128 Q136 120 142 146" fill="none" stroke={INK} strokeWidth={10} strokeLinecap="round" />
      <Path d="M92 136 Q60 128 54 154" fill="none" stroke={INK} strokeWidth={10} strokeLinecap="round" />
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: PAPER },
  close: {
    position: "absolute",
    top: 48,
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: INK,
  },
  play: {
    position: "absolute",
    top: 48,
    left: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: INK,
  },
});

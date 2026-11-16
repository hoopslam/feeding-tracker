import { useEffect, useRef, useState } from "react";
import { AppState, FlatList, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Ellipse, Line, Path, Rect } from "react-native-svg";

import { CloseIcon } from "@/ui/icons";
import { Text } from "@/ui/ui";

const INK = "black";
const PAPER = "white";
const SLIDE_MS = 20_000;

export const CARD_KINDS = [
  "stripes",
  "checker",
  "bullseye",
  "face",
  "spiral",
  "dots",
  "zigzag",
  "shapes",
  "cross",
  "diamond",
  "rings",
  "halves",
  "grid",
  "triangle",
  "corners",
  "waves",
  "steps",
  "rays",
  "plus",
  "bars",
] as const;

export type CardKind = (typeof CARD_KINDS)[number];

export function ContrastThumb({ kind, size }: { kind: CardKind; size: number }) {
  return (
    <View style={{ width: size, height: size, backgroundColor: PAPER }}>
      <CardArt kind={kind} width={size} height={heightOf(size)} />
    </View>
  );
}

function heightOf(size: number) {
  return size;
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
  const list = useRef<FlatList<CardKind>>(null);
  const [index, setIndex] = useState(initialIndex);
  const [playing, setPlaying] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState === "active");

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => setForeground(next === "active"));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!playing || !foreground) return;
    const timer = setInterval(() => {
      setIndex((current) => (current + 1) % CARD_KINDS.length);
    }, SLIDE_MS);
    return () => clearInterval(timer);
  }, [playing, foreground]);

  useEffect(() => {
    list.current?.scrollToIndex({ index, animated: true });
  }, [index]);

  return (
    <View style={styles.fill}>
      <FlatList
        ref={list}
        data={CARD_KINDS}
        horizontal
        pagingEnabled
        initialScrollIndex={initialIndex}
        getItemLayout={(_data, itemIndex) => ({ length: width, offset: width * itemIndex, index: itemIndex })}
        keyExtractor={(item) => item}
        onMomentumScrollEnd={(event) => {
          const next = Math.round(event.nativeEvent.contentOffset.x / width);
          if (next >= 0 && next < CARD_KINDS.length) setIndex(next);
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
        <Text style={styles.playText}>{playing ? pauseLabel : playLabel}</Text>
      </Pressable>
    </View>
  );
}

function CardArt({ kind, width, height }: { kind: CardKind; width: number; height: number }) {
  if (kind === "stripes") {
    const bars = Array.from({ length: 12 }, (_, index) => index);
    return (
      <Svg width={width} height={height}>
        {bars.map((index) => (
          <Rect key={index} x={(width / 12) * index} y={0} width={width / 24} height={height} fill={INK} />
        ))}
      </Svg>
    );
  }
  if (kind === "checker") {
    const cells = 8;
    const size = Math.min(width, height) / cells;
    const boxes = [];
    for (let row = 0; row < cells + 2; row += 1) {
      for (let col = 0; col < cells + 2; col += 1) {
        if ((row + col) % 2 === 0) boxes.push(`${row}-${col}`);
      }
    }
    return (
      <Svg width={width} height={height}>
        {boxes.map((key) => {
          const [row, col] = key.split("-").map(Number);
          return <Rect key={key} x={col * size} y={row * size} width={size} height={size} fill={INK} />;
        })}
      </Svg>
    );
  }
  if (kind === "bullseye") {
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(width, height) * 0.42;
    return (
      <Svg width={width} height={height}>
        <Circle cx={cx} cy={cy} r={radius} fill={INK} />
        <Circle cx={cx} cy={cy} r={radius * 0.66} fill={PAPER} />
        <Circle cx={cx} cy={cy} r={radius * 0.33} fill={INK} />
      </Svg>
    );
  }
  if (kind === "face") {
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(width, height) * 0.32;
    return (
      <Svg width={width} height={height}>
        <Circle cx={cx} cy={cy} r={radius} fill="none" stroke={INK} strokeWidth={14} />
        <Circle cx={cx - radius * 0.35} cy={cy - radius * 0.15} r={radius * 0.1} fill={INK} />
        <Circle cx={cx + radius * 0.35} cy={cy - radius * 0.15} r={radius * 0.1} fill={INK} />
        <Path
          d={`M ${cx - radius * 0.35} ${cy + radius * 0.2} Q ${cx} ${cy + radius * 0.55} ${cx + radius * 0.35} ${cy + radius * 0.2}`}
          fill="none"
          stroke={INK}
          strokeWidth={12}
          strokeLinecap="round"
        />
      </Svg>
    );
  }
  if (kind === "spiral") {
    const cx = width / 2;
    const cy = height / 2;
    let d = `M ${cx} ${cy}`;
    for (let step = 0; step < 720; step += 8) {
      const angle = (step * Math.PI) / 180;
      const radius = step * 0.35;
      d += ` L ${cx + Math.cos(angle) * radius} ${cy + Math.sin(angle) * radius}`;
    }
    return (
      <Svg width={width} height={height}>
        <Path d={d} fill="none" stroke={INK} strokeWidth={10} strokeLinecap="round" />
      </Svg>
    );
  }
  if (kind === "dots") {
    const dots = [];
    const gap = 48;
    for (let y = gap; y < height; y += gap) {
      for (let x = gap; x < width; x += gap) dots.push(`${x}-${y}`);
    }
    return (
      <Svg width={width} height={height}>
        {dots.map((key) => {
          const [x, y] = key.split("-").map(Number);
          return <Circle key={key} cx={x} cy={y} r={10} fill={INK} />;
        })}
      </Svg>
    );
  }
  if (kind === "zigzag") {
    let d = `M 0 ${height * 0.2}`;
    const span = 40;
    for (let x = 0; x <= width + span; x += span) {
      const y = height * (x / span % 2 === 0 ? 0.35 : 0.65);
      d += ` L ${x} ${y}`;
    }
    return (
      <Svg width={width} height={height}>
        <Path d={d} fill="none" stroke={INK} strokeWidth={16} strokeLinejoin="round" />
      </Svg>
    );
  }
  const cx = width / 2;
  const cy = height / 2;
  if (kind === "cross") {
    return (
      <Svg width={width} height={height}>
        <Rect x={cx - 28} y={40} width={56} height={height - 80} fill={INK} />
        <Rect x={40} y={cy - 28} width={width - 80} height={56} fill={INK} />
      </Svg>
    );
  }
  if (kind === "diamond") {
    return (
      <Svg width={width} height={height}>
        <Path d={`M ${cx} 80 L ${width - 50} ${cy} L ${cx} ${height - 80} L 50 ${cy} Z`} fill={INK} />
        <Path d={`M ${cx} 160 L ${width - 120} ${cy} L ${cx} ${height - 160} L 120 ${cy} Z`} fill={PAPER} />
      </Svg>
    );
  }
  if (kind === "rings") {
    return (
      <Svg width={width} height={height}>
        {[0.2, 0.35, 0.5, 0.65].map((scale) => (
          <Circle key={scale} cx={cx} cy={cy} r={Math.min(width, height) * scale} fill="none" stroke={INK} strokeWidth={10} />
        ))}
      </Svg>
    );
  }
  if (kind === "halves") {
    return (
      <Svg width={width} height={height}>
        <Rect x={0} y={0} width={width / 2} height={height} fill={INK} />
      </Svg>
    );
  }
  if (kind === "grid") {
    const lines = [];
    for (let x = 40; x < width; x += 48) lines.push(`v-${x}`);
    for (let y = 40; y < height; y += 48) lines.push(`h-${y}`);
    return (
      <Svg width={width} height={height}>
        {lines.map((key) =>
          key.startsWith("v") ? (
            <Line key={key} x1={Number(key.slice(2))} y1={0} x2={Number(key.slice(2))} y2={height} stroke={INK} strokeWidth={4} />
          ) : (
            <Line key={key} x1={0} y1={Number(key.slice(2))} x2={width} y2={Number(key.slice(2))} stroke={INK} strokeWidth={4} />
          ),
        )}
      </Svg>
    );
  }
  if (kind === "triangle") {
    return (
      <Svg width={width} height={height}>
        <Path d={`M ${cx} 70 L ${width - 40} ${height - 70} L 40 ${height - 70} Z`} fill={INK} />
      </Svg>
    );
  }
  if (kind === "corners") {
    const arm = Math.min(width, height) * 0.22;
    return (
      <Svg width={width} height={height}>
        <Path d={`M 24 24 H ${24 + arm} M 24 24 V ${24 + arm}`} stroke={INK} strokeWidth={16} />
        <Path d={`M ${width - 24} 24 H ${width - 24 - arm} M ${width - 24} 24 V ${24 + arm}`} stroke={INK} strokeWidth={16} />
        <Path d={`M 24 ${height - 24} H ${24 + arm} M 24 ${height - 24} V ${height - 24 - arm}`} stroke={INK} strokeWidth={16} />
        <Path d={`M ${width - 24} ${height - 24} H ${width - 24 - arm} M ${width - 24} ${height - 24} V ${height - 24 - arm}`} stroke={INK} strokeWidth={16} />
      </Svg>
    );
  }
  if (kind === "waves") {
    let d = "";
    for (let row = 0; row < 6; row += 1) {
      const y = height * (0.15 + row * 0.12);
      d += `M 0 ${y}`;
      for (let x = 0; x <= width; x += 20) d += ` L ${x} ${y + Math.sin(x / 28) * 18}`;
    }
    return (
      <Svg width={width} height={height}>
        <Path d={d} fill="none" stroke={INK} strokeWidth={8} />
      </Svg>
    );
  }
  if (kind === "steps") {
    const boxes = Array.from({ length: 6 }, (_, index) => index);
    return (
      <Svg width={width} height={height}>
        {boxes.map((index) => (
          <Rect key={index} x={30 + index * 28} y={height * 0.7 - index * 36} width={width * 0.55} height={28} fill={INK} />
        ))}
      </Svg>
    );
  }
  if (kind === "rays") {
    const rays = Array.from({ length: 12 }, (_, index) => index);
    return (
      <Svg width={width} height={height}>
        {rays.map((index) => {
          const angle = (index / 12) * Math.PI * 2;
          return (
            <Line
              key={index}
              x1={cx}
              y1={cy}
              x2={cx + Math.cos(angle) * width}
              y2={cy + Math.sin(angle) * height}
              stroke={INK}
              strokeWidth={8}
            />
          );
        })}
      </Svg>
    );
  }
  if (kind === "plus") {
    return (
      <Svg width={width} height={height}>
        <Circle cx={cx} cy={cy} r={Math.min(width, height) * 0.28} fill={INK} />
        <Rect x={cx - 16} y={cy - 70} width={32} height={140} fill={PAPER} />
        <Rect x={cx - 70} y={cy - 16} width={140} height={32} fill={PAPER} />
      </Svg>
    );
  }
  if (kind === "bars") {
    const widths = [0.15, 0.4, 0.22, 0.55, 0.3];
    return (
      <Svg width={width} height={height}>
        {widths.map((portion, index) => (
          <Rect key={portion} x={24} y={40 + index * 48} width={(width - 48) * portion} height={28} fill={INK} />
        ))}
      </Svg>
    );
  }
  return (
    <Svg width={width} height={height}>
      <Rect x={cx - 90} y={cy - 150} width={180} height={180} fill={INK} />
      <Circle cx={cx} cy={cy + 120} r={90} fill="none" stroke={INK} strokeWidth={16} />
      <Ellipse cx={cx} cy={cy + 40} rx={40} ry={24} fill={PAPER} />
      <Line x1={cx - 140} y1={cy - 40} x2={cx + 140} y2={cy - 40} stroke={INK} strokeWidth={12} />
    </Svg>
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
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: INK,
  },
  playText: { color: PAPER, fontWeight: "800" },
});

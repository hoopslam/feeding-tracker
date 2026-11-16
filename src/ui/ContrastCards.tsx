import { FlatList, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Ellipse, Line, Path, Rect } from "react-native-svg";

import { Text } from "@/ui/ui";

const INK = "black";
const PAPER = "white";

const CARDS = ["stripes", "checker", "bullseye", "face", "spiral", "dots", "zigzag", "shapes"] as const;

export function ContrastCards({ onClose, closeLabel }: { onClose: () => void; closeLabel: string }) {
  const { width, height } = useWindowDimensions();
  return (
    <View style={styles.fill}>
      <FlatList
        data={CARDS}
        horizontal
        pagingEnabled
        keyExtractor={(item) => item}
        renderItem={({ item }) => (
          <View style={{ width, height, backgroundColor: PAPER }}>
            <CardArt kind={item} width={width} height={height} />
          </View>
        )}
      />
      <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={styles.close}>
        <Text style={styles.closeText}>{closeLabel}</Text>
      </Pressable>
    </View>
  );
}

function CardArt({ kind, width, height }: { kind: (typeof CARDS)[number]; width: number; height: number }) {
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
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: INK,
    borderRadius: 12,
  },
  closeText: { color: PAPER, fontWeight: "800" },
});

import { Text as SvgText } from "react-native-svg";

export type ChartPad = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

/** Left gutter holds the rotated y title. Tick labels end just before the plot. */
export function chartPad(compact = false): ChartPad {
  return compact
    ? { left: 40, right: 4, top: 6, bottom: 16 }
    : { left: 64, right: 8, top: 10, bottom: 36 };
}

const TITLE_X = 12;

export function YAxisTitle({
  label,
  height,
  fill,
  pad,
}: {
  label: string;
  height: number;
  fill: string;
  pad: ChartPad;
}) {
  const y = pad.top + (height - pad.top - pad.bottom) / 2;
  return (
    <SvgText
      x={TITLE_X}
      y={y}
      fill={fill}
      fontSize={11}
      fontWeight="700"
      textAnchor="middle"
      transform={`rotate(-90 ${TITLE_X} ${y})`}
    >
      {label}
    </SvgText>
  );
}

export function XAxisTitle({
  label,
  height,
  fill,
  pad,
}: {
  label: string;
  height: number;
  fill: string;
  pad: ChartPad;
}) {
  return (
    <SvgText x={pad.left} y={height - 4} fill={fill} fontSize={11} fontWeight="700">
      {label}
    </SvgText>
  );
}

export function yTickX(pad: ChartPad): number {
  return pad.left - 6;
}

export function xTickY(height: number, compact = false): number {
  return compact ? height - 3 : height - 18;
}

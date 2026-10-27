import Svg, { Path } from "react-native-svg";

/**
 * Shared line icons. Drawn with react-native-svg so Android and web
 * get the same shapes. expo-symbols is iOS-only and is not used here.
 */

export function GearIcon({ color, size = 24 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 15.4a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8Z"
        stroke={color}
        strokeWidth={1.8}
      />
      <Path
        d="M12 3.2v2.1M12 18.7v2.1M4.7 6.1l1.5 1.5M17.8 16.4l1.5 1.5M3.2 12h2.1M18.7 12h2.1M4.7 17.9l1.5-1.5M17.8 7.6l1.5-1.5"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function BottleIcon({ color, size = 28 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9.2 2.8h5.6v2.1c2.1.5 3.4 1.9 3.4 4v9.2c0 1.7-1.5 3.1-3.4 3.1H9.2c-1.9 0-3.4-1.4-3.4-3.1V8.9c0-2.1 1.3-3.5 3.4-4V2.8Z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path d="M8.6 13.2h6.8" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function TabIcon({
  name,
  color,
  size = 24,
}: {
  name: "home" | "history" | "growth" | "care";
  color: string;
  size?: number;
}) {
  const common = { stroke: color, strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {name === "home" ? (
        <Path d="M4.5 11.2 12 4.8l7.5 6.4V19a1.4 1.4 0 0 1-1.4 1.4h-3.6v-5.2H9.5v5.2H5.9A1.4 1.4 0 0 1 4.5 19v-7.8Z" {...common} />
      ) : null}
      {name === "history" ? (
        <>
          <Path d="M12 20.2a8.2 8.2 0 1 0-7.4-4.7" {...common} />
          <Path d="M4.2 12.4V8.2H8.4M12 8.2V12.4l2.8 1.8" {...common} />
        </>
      ) : null}
      {name === "growth" ? (
        <Path d="M4.2 16.6 9 12.2l3.2 2.4 7.2-7.4M15.2 7.2H19.4V11.4" {...common} />
      ) : null}
      {name === "care" ? (
        <>
          <Path d="M7 4.8h10a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6.8a2 2 0 0 1 2-2Z" {...common} />
          <Path d="M9 4.2h6v2.2a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V4.2ZM8.2 12.2h7.6M8.2 16h5" {...common} />
        </>
      ) : null}
    </Svg>
  );
}

export function WetIcon({ color, size = 22 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3.6c2.8 3.6 6.2 7 6.2 10.2a6.2 6.2 0 0 1-12.4 0C5.8 10.6 9.2 7.2 12 3.6Z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function DirtyIcon({ color, size = 22 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M8.2 16.6c.2-2.4 1.6-3.6 3.8-3.6 0-2.6 1.6-4.4 3.6-4.4 1.8 0 3.2 1.2 3.2 3 1.4.2 2.4 1.4 2.4 2.8 0 1.6-1.4 2.8-3.2 2.8H8.4c-1.6 0-2.8-1-2.8-2.4 0-1.2.8-2.2 2-2.4"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M9.2 16.6c.6 1.6 2 2.6 3.6 2.6" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function DiaperKindMarks({
  kind,
  color,
  size = 22,
}: {
  kind: "pee" | "poop" | "both";
  color: string;
  size?: number;
}) {
  if (kind === "both") {
    return (
      <>
        <WetIcon color={color} size={size} />
        <DirtyIcon color={color} size={size} />
      </>
    );
  }
  if (kind === "pee") return <WetIcon color={color} size={size} />;
  return <DirtyIcon color={color} size={size} />;
}

export function DiaperIcon({ color, size = 28 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 7.2c0-1.2 1.4-2.2 3.2-2.2h7.6C17.6 5 19 6 19 7.2V13c0 3.4-2.6 6.2-7 6.2S5 16.4 5 13V7.2Z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path
        d="M8.2 11.2c.7 1.5 2 2.3 3.8 2.3s3.1-.8 3.8-2.3"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

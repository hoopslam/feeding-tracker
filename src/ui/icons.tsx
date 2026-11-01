import Svg, { Path } from "react-native-svg";

/**
 * Shared line icons. Drawn with react-native-svg so Android and web
 * get the same shapes. expo-symbols is iOS-only and is not used here.
 */

export function GearIcon({ color, size = 24 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M10.2 2.6h3.6l.5 2.2a6.8 6.8 0 0 1 1.8.8l2-1.1 2.5 2.5-1.1 2c.4.6.6 1.2.8 1.8l2.2.5v3.6l-2.2.5a6.8 6.8 0 0 1-.8 1.8l1.1 2-2.5 2.5-2-1.1a6.8 6.8 0 0 1-1.8.8l-.5 2.2h-3.6l-.5-2.2a6.8 6.8 0 0 1-1.8-.8l-2 1.1-2.5-2.5 1.1-2a6.8 6.8 0 0 1-.8-1.8l-2.2-.5V9.8l2.2-.5c.2-.6.4-1.2.8-1.8l-1.1-2 2.5-2.5 2 1.1c.5-.3 1.1-.6 1.8-.8l.5-2.2Z"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z" stroke={color} strokeWidth={1.6} />
    </Svg>
  );
}

export function BottleIcon({ color, size = 28 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M10.2 1.8h3.6c.7 0 1.2.5 1.2 1.2S14.5 4.2 13.8 4.2h-.4v1.1h2c.9 0 1.6.7 1.6 1.6v.5H7v-.5c0-.9.7-1.6 1.6-1.6h2V4.2h-.4c-.7 0-1.2-.5-1.2-1.2s.5-1.2 1.2-1.2Z"
        fill={color}
      />
      <Path
        d="M4.6 8.4h14.8c1.3 0 2.2 1.3 2.2 2.8v6.2c0 2.6-2.6 4.8-5.8 4.8H8.2c-3.2 0-5.8-2.2-5.8-4.8v-6.2c0-1.5.9-2.8 2.2-2.8Z"
        fill={color}
      />
      <Path d="M7.4 14.6h9.2" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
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
        d="M6.2 5.2h11.6c.9 0 1.6.7 1.6 1.6v1.1c1.5.2 2.6 1.4 2.6 3v.4c0 4.4-3 7.7-7.8 7.7h-4.4C5 19 2 15.7 2 11.3v-.4c0-1.6 1.1-2.8 2.6-3V6.8c0-.9.7-1.6 1.6-1.6Z"
        fill={color}
      />
      <Path d="M3.1 8.6h2.4v3.1H3.1zM18.5 8.6H21v3.1h-2.5z" fill={color} />
      <Path d="M7 6.4h10M8.2 14.6h7.6" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
}

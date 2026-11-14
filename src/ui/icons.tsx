import Svg, { Path } from "react-native-svg";

/**
 * Shared line icons. Drawn with react-native-svg so Android and web
 * get the same shapes. expo-symbols is iOS-only and is not used here.
 */

export function SunIcon({ color, size = 24 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Z" stroke={color} strokeWidth={2} />
      <Path
        d="M12 3.5v1.8M12 18.7v1.8M4.8 4.8l1.3 1.3M17.9 17.9l1.3 1.3M3.5 12h1.8M18.7 12h1.8M4.8 19.2l1.3-1.3M17.9 6.1l1.3-1.3"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

export function MoonIcon({ color, size = 24 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M16.2 14.8A6.4 6.4 0 0 1 9.2 4.6 6.6 6.6 0 1 0 19.4 14.8 6.4 6.4 0 0 1 16.2 14.8Z"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function SleepIcon({ color, size = 24 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 16.5h16M6.5 16.5v-2.2h11v2.2M7 14.3c.4-2.4 2.2-4.3 5-4.3s4.6 1.9 5 4.3"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M15.2 5.2h4.2l-4.2 3.6h4.2" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function EllipsisIcon({ color, size = 22 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 6.2a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4ZM12 13.2a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4ZM12 20.2a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4Z"
        fill={color}
      />
    </Svg>
  );
}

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

/** Tabler Icons `baby-bottle`, MIT. https://github.com/tabler/tabler-icons */
export function BottleIcon({ color, size = 24 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 10h14" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M8 6h8" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path
        d="M9 6v-2a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v2"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M7 10v10a2 2 0 0 0 2 2h6a2 2 0 0 0 2 -2v-10"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M7 15h10" stroke={color} strokeWidth={2} strokeLinecap="round" />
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

/** Original diaper outline in the Tabler 24-grid, 2px round-stroke style. Side tabs stick out from the waist. */
export function DiaperIcon({ color, size = 24 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M8 7.5h8M7 9.5h10"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
      <Path
        d="M7.2 9.5v2.2c0 4.6 2.1 7.8 4.8 7.8s4.8-3.2 4.8-7.8V9.5"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M3.8 9.2h3.4v3.6H3.8zM16.8 9.2H20.2v3.6h-3.4z"
        stroke={color}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <Path d="M9.2 15.2c.8.9 1.7 1.3 2.8 1.3s2-.4 2.8-1.3" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

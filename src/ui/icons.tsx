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

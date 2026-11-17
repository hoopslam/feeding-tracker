import Svg, { Path } from "react-native-svg";
import {
  ChartLine,
  ChevronLeft,
  Cloud,
  Droplet,
  EllipsisVertical,
  HandHeart,
  History,
  House,
  Moon,
  Pencil,
  Settings,
  Sun,
  Trash2,
  X,
} from "lucide-react-native";

/**
 * One icon set: Lucide, drawn with react-native-svg.
 * Change, bottle, and sleep use Tabler outlines (MIT): `diaper`, `baby-bottle`, and `zzz`.
 * The dirty mark uses `cloud`. Wet uses `droplet`.
 */

type IconProps = { color: string; size?: number };

function glyph(Icon: typeof Sun, { color, size = 24 }: IconProps) {
  return <Icon color={color} size={size} strokeWidth={2} />;
}

export function SunIcon(props: IconProps) {
  return glyph(Sun, props);
}

export function MoonIcon(props: IconProps) {
  return glyph(Moon, props);
}

/** Tabler Icons `zzz`, MIT. https://github.com/tabler/tabler-icons */
export function SleepIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 12h6l-6 8h6" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M14 4h6l-6 8h6" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function EllipsisIcon(props: IconProps) {
  return glyph(EllipsisVertical, { size: 22, ...props });
}

export function GearIcon(props: IconProps) {
  return glyph(Settings, props);
}

/** Tabler Icons `baby-bottle`, MIT. https://github.com/tabler/tabler-icons */
export function BottleIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 10h14" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 2v2" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 4a5 5 0 0 1 5 5v11a2 2 0 0 1 -2 2h-6a2 2 0 0 1 -2 -2v-11a5 5 0 0 1 5 -5z" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function PencilIcon(props: IconProps) {
  return glyph(Pencil, props);
}

export function ChevronLeftIcon(props: IconProps) {
  return glyph(ChevronLeft, props);
}

export function TrashIcon(props: IconProps) {
  return glyph(Trash2, props);
}

export function CloseIcon(props: IconProps) {
  return glyph(X, props);
}

export function TabIcon({
  name,
  color,
  size = 24,
}: {
  name: "home" | "history" | "growth" | "care" | "settings";
  color: string;
  size?: number;
}) {
  const Icon =
    name === "home" ? House : name === "history" ? History : name === "growth" ? ChartLine : name === "settings" ? Settings : HandHeart;
  return <Icon color={color} size={size} strokeWidth={2} />;
}

export function WetIcon(props: IconProps) {
  return glyph(Droplet, props);
}

export function DirtyIcon(props: IconProps) {
  return glyph(Cloud, props);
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

/** Tabler Icons `diaper`, MIT. https://github.com/tabler/tabler-icons */
export function DiaperIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 8.323c0 -.579 0 -.868 .044 -1.11a2.7 2.7 0 0 1 2.17 -2.169c.239 -.044 .529 -.044 1.109 -.044h11.353c.579 0 .868 0 1.11 .044a2.7 2.7 0 0 1 2.169 2.17c.044 .24 .044 .53 .044 1.11v2.676a9 9 0 0 1 -18 0l.001 -2.677"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M17 9h4" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M3 9h4" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M14.25 19.7v-1.4a6.3 6.3 0 0 1 6.3 -6.3" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M9.75 19.7v-1.4a6.3 6.3 0 0 0 -6.3 -6.3" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

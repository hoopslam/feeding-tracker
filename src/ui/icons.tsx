import {
  AudioLines,
  Baby,
  Bed,
  ChartLine,
  ChevronLeft,
  Cloud,
  Droplet,
  EllipsisVertical,
  History,
  House,
  Milk,
  Moon,
  Pencil,
  Settings,
  Sun,
  Trash2,
} from "lucide-react-native";

/**
 * One icon set: Lucide, drawn with react-native-svg.
 * Lucide has no diaper icon. The change mark uses `baby`.
 * The dirty mark uses `cloud`. Wet uses `droplet`. Bottle uses `milk`.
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

export function SleepIcon(props: IconProps) {
  return glyph(Bed, props);
}

export function EllipsisIcon(props: IconProps) {
  return glyph(EllipsisVertical, { size: 22, ...props });
}

export function GearIcon(props: IconProps) {
  return glyph(Settings, props);
}

export function BottleIcon(props: IconProps) {
  return glyph(Milk, props);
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
    name === "home" ? House : name === "history" ? History : name === "growth" ? ChartLine : name === "settings" ? Settings : AudioLines;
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

export function DiaperIcon(props: IconProps) {
  return glyph(Baby, props);
}

import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { sessionStart, type Session, type SessionStart } from "@/domain/session";
import type { DiaperKind, Side } from "@/domain/types";
import { useActions } from "@/state/actions";
import { useSettings, useT } from "@/state/settings";
import { ChangeKindIcon, CloseIcon } from "@/ui/icons";
import { SessionGlyph } from "@/ui/SessionGlyph";
import { Text } from "@/ui/text";
import { radius, space, TOUCH, useColors } from "@/ui/theme";

const STARTS: readonly SessionStart[] = ["left", "right", "bottle", "sleep"];
const CHANGES: readonly DiaperKind[] = ["pee", "poop", "both"];
const GLYPH = 48;

/**
 * Home's top row, away from the tab bar so that neither is tapped by mistake. A start is one tap.
 * A change is two: the row turns into wet, dirty, or both in the same place.
 */
export function Dock({ running, nextSide }: { running: Session | null; nextSide: Side | null }) {
  const { trackSleep } = useSettings();
  const colors = useColors();
  const actions = useActions();
  const t = useT();
  const [choosing, setChoosing] = useState(false);
  const runningStart = running ? sessionStart(running) : null;

  const startItem = (start: SessionStart) => {
    const suggested = !running && start === nextSide;
    const active = start === runningStart;
    return (
      <DockItem
        key={start}
        label={t(start)}
        note={active ? t("onNow") : suggested ? t("next") : null}
        ringed={suggested}
        disabled={active}
        onPress={() => void actions.start(start)}
      >
        <SessionGlyph start={start} size={GLYPH} />
      </DockItem>
    );
  };

  return (
    <View style={[styles.dock, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      {choosing ? (
        <>
          {CHANGES.map((kind) => (
            <DockItem
              key={kind}
              label={t(kind)}
              onPress={() => {
                setChoosing(false);
                void actions.logChange(kind);
              }}
            >
              <View style={[styles.circle, { backgroundColor: colors.change }]}>
                <ChangeKindIcon kind={kind} color={colors.onAccent} size={26} />
              </View>
            </DockItem>
          ))}
          <DockItem label={t("cancel")} onPress={() => setChoosing(false)}>
            <View style={[styles.circle, { borderWidth: 1, borderColor: colors.outline }]}>
              <CloseIcon color={colors.text} />
            </View>
          </DockItem>
        </>
      ) : (
        <>
          {STARTS.slice(0, 3).map(startItem)}
          <DockItem label={t("change")} onPress={() => setChoosing(true)}>
            <SessionGlyph start="change" size={GLYPH} />
          </DockItem>
          {trackSleep ? startItem("sleep") : null}
        </>
      )}
    </View>
  );
}

function DockItem({
  label,
  note = null,
  ringed = false,
  disabled = false,
  onPress,
  children,
}: {
  label: string;
  note?: string | null;
  /** Marks the side to use next. */
  ringed?: boolean;
  disabled?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={note ? `${label}, ${note}` : label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.item, { opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={[styles.ring, { borderColor: ringed ? colors.feedText : "transparent" }]}>{children}</View>
      <Text variant="label" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
      {/* Always there, so the row below does not move when a note comes or goes. */}
      <Text variant="label" tone="textMuted" numberOfLines={1} maxFontSizeMultiplier={1.3} style={styles.note}>
        {note ?? " "}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dock: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderWidth: 1,
    borderRadius: radius.card,
    marginHorizontal: space.m,
    paddingTop: space.s,
    paddingBottom: space.xs,
  },
  item: { flex: 1, minHeight: TOUCH, alignItems: "center", gap: space.xs },
  ring: { borderWidth: 2, borderRadius: radius.round, padding: 3 },
  note: { marginTop: -space.xs, fontSize: 12, lineHeight: 16 },
  circle: { width: GLYPH, height: GLYPH, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
});

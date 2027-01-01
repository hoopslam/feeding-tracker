import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { isoToLocalParts } from "@/domain/dates";
import type { DraftError } from "@/domain/entryDraft";
import { looksForgotten, type Session } from "@/domain/session";
import type { Sleep } from "@/domain/types";
import { useActions } from "@/state/actions";
import { useT } from "@/state/settings";
import { Button, Problem } from "@/ui/controls";
import { Text } from "@/ui/text";
import { space } from "@/ui/theme";
import { useMinute } from "@/ui/useNow";
import { WhenField, type When } from "@/ui/WhenField";

/** Asks about a sleep that has run past its limit. Nothing until then. */
export function StillSleeping({ session }: { session: Session }) {
  const t = useT();
  const forgotten = looksForgotten(session, useMinute());
  if (!forgotten || session.kind !== "sleep") return null;
  return (
    <View style={styles.question}>
      <Text variant="heading">{t("stillSleeping")}</Text>
      <WakeTime sleep={session.row} />
    </View>
  );
}

/** Ends a forgotten sleep when it really ended, instead of now. */
function WakeTime({ sleep }: { sleep: Sleep }) {
  const actions = useActions();
  const t = useT();
  const [woke, setWoke] = useState<When | null>(null);
  const [error, setError] = useState<DraftError | null>(null);
  if (!woke) {
    return <Button label={t("setWakeTime")} onPress={() => setWoke(isoToLocalParts(new Date().toISOString()))} />;
  }
  return (
    <>
      <WhenField label={t("woke")} value={woke} onChange={setWoke} />
      <Problem text={error ? t(error) : null} />
      <Button label={t("save")} onPress={() => void actions.setWakeTime(sleep, woke).then(setError)} />
    </>
  );
}

const styles = StyleSheet.create({ question: { gap: space.s } });

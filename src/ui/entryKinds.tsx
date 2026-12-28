import { StyleSheet, View } from "react-native";

import { createDiaper } from "@/domain/diapers";
import {
  applyDiaperDraft,
  applyFeedDraft,
  applySleepDraft,
  diaperDraft,
  feedDraft,
  pastFeedDraft,
  sleepDraft,
  type DiaperDraft,
  type FeedDraft,
  type SleepDraft,
} from "@/domain/entryDraft";
import { startBreastFeed } from "@/domain/feeds";
import { startSleep } from "@/domain/sleep";
import type { Diaper, Feed, Sleep } from "@/domain/types";
import { useT } from "@/state/settings";
import { Button, Choice, TextField } from "@/ui/controls";
import type { EntryKind, FieldsProps } from "@/ui/EntryScreen";
import { ChangeKindIcon } from "@/ui/icons";
import { StoolColorField } from "@/ui/StoolColorField";
import { space } from "@/ui/theme";
import { WhenField } from "@/ui/WhenField";

export const FEED: EntryKind<Feed, FeedDraft> = {
  newTitle: "pastFeed",
  editTitle: "feed",
  rows: (log) => log.feeds,
  create: (seed, log) => ({
    row: startBreastFeed({ ...seed, side: "left" }),
    draft: pastFeedDraft(log.feeds, seed.nowIso),
  }),
  toDraft: feedDraft,
  apply: applyFeedDraft,
  toWrite: (row) => ({ kind: "feed", row }),
  toSession: (row) => ({ kind: "feed", row }),
  Fields: FeedFields,
};

export const SLEEP: EntryKind<Sleep, SleepDraft> = {
  newTitle: "pastSleep",
  editTitle: "sleep",
  rows: (log) => log.sleeps,
  create: (seed) => {
    const row = { ...startSleep(seed), endedAt: seed.nowIso };
    return { row, draft: sleepDraft(row) };
  },
  toDraft: sleepDraft,
  apply: applySleepDraft,
  toWrite: (row) => ({ kind: "sleep", row }),
  toSession: (row) => ({ kind: "sleep", row }),
  Fields: SleepFields,
};

export const DIAPER: EntryKind<Diaper, DiaperDraft> = {
  newTitle: "pastChange",
  editTitle: "change",
  rows: (log) => log.diapers,
  create: (seed) => {
    const row = createDiaper({ ...seed, kind: "pee" });
    return { row, draft: diaperDraft(row) };
  },
  toDraft: diaperDraft,
  apply: applyDiaperDraft,
  toWrite: (row) => ({ kind: "diaper", row }),
  toSession: () => null,
  Fields: DiaperFields,
};

function FeedFields({ draft, change }: FieldsProps<FeedDraft>) {
  const t = useT();
  return (
    <>
      <Choice
        label={t("feed")}
        value={draft.kind}
        onChange={(kind) => change({ kind })}
        options={[
          { value: "breast", label: t("breast") },
          { value: "bottle", label: t("bottle") },
        ]}
      />
      <WhenField label={t("started")} value={draft.start} onChange={(start) => change({ start })} />
      {draft.kind === "breast" ? <BreastFields draft={draft} change={change} /> : <BottleFields draft={draft} change={change} />}
      <TextField label={t("note")} value={draft.note} onChangeText={(note) => change({ note })} />
    </>
  );
}

function BreastFields({ draft, change }: FieldsProps<FeedDraft>) {
  const t = useT();
  const minutes = (text: string) => text.replace(/\D/g, "").slice(0, 3);
  return (
    <>
      <Choice
        label={t("firstSide")}
        value={draft.firstSide}
        onChange={(firstSide) => change({ firstSide })}
        options={[
          { value: "left", label: t("leftFirst") },
          { value: "right", label: t("rightFirst") },
        ]}
      />
      <View style={styles.pair}>
        <View style={styles.half}>
          <TextField
            label={t("leftMinutes")}
            value={draft.leftMin}
            keyboardType="number-pad"
            onChangeText={(text) => change({ leftMin: minutes(text) })}
          />
        </View>
        <View style={styles.half}>
          <TextField
            label={t("rightMinutes")}
            value={draft.rightMin}
            keyboardType="number-pad"
            onChangeText={(text) => change({ rightMin: minutes(text) })}
          />
        </View>
      </View>
    </>
  );
}

function BottleFields({ draft, change }: FieldsProps<FeedDraft>) {
  const t = useT();
  return (
    <>
      {draft.end ? (
        <WhenField label={t("ended")} value={draft.end} onChange={(end) => change({ end })} />
      ) : (
        <Button label={t("addEnd")} onPress={() => change({ end: draft.start })} />
      )}
      <TextField
        label={`${t("bottleAmount")} (ml)`}
        value={draft.ml}
        keyboardType="number-pad"
        maxLength={3}
        onChangeText={(ml) => change({ ml })}
      />
      <Choice
        label={t("contents")}
        value={draft.contents}
        onChange={(contents) => change({ contents })}
        options={[
          { value: "formula", label: t("formula") },
          { value: "breast_milk", label: t("breastMilk") },
        ]}
      />
    </>
  );
}

function SleepFields({ draft, change }: FieldsProps<SleepDraft>) {
  const t = useT();
  return (
    <>
      <WhenField label={t("fellAsleep")} value={draft.start} onChange={(start) => change({ start })} />
      <WhenField label={t("woke")} value={draft.end} onChange={(end) => change({ end })} />
    </>
  );
}

function DiaperFields({ draft, change }: FieldsProps<DiaperDraft>) {
  const t = useT();
  return (
    <>
      <Choice
        label={t("change")}
        value={draft.kind}
        onChange={(kind) => change({ kind })}
        options={(["pee", "poop", "both"] as const).map((kind) => ({
          value: kind,
          label: t(kind),
          icon: (color) => <ChangeKindIcon kind={kind} color={color} size={20} />,
        }))}
      />
      <WhenField label={t("changedAt")} value={draft.at} onChange={(at) => change({ at })} />
      {draft.kind === "pee" ? null : <StoolColorField value={draft.color} onChange={(color) => change({ color })} />}
      <TextField label={t("note")} value={draft.note} onChangeText={(note) => change({ note })} />
    </>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: "row", gap: space.s },
  half: { flex: 1 },
});

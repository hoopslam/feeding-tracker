import { StyleSheet, View } from "react-native";

import { createDiaper } from "@/domain/diapers";
import {
  applyDiaperDraft,
  applyFeedDraft,
  applyRunningFeedDraft,
  applyRunningSleepDraft,
  applyRunningTummyDraft,
  applySleepDraft,
  applyTummyDraft,
  diaperDraft,
  feedDraft,
  pastFeedDraft,
  sleepDraft,
  tummyDraft,
  type DiaperDraft,
  type FeedDraft,
  type SleepDraft,
  type TummyDraft,
} from "@/domain/entryDraft";
import { startBreastFeed } from "@/domain/feeds";
import { startSleep } from "@/domain/sleep";
import { finishedTummy, QUICK_MINUTES } from "@/domain/tummy";
import type { Diaper, Feed, Sleep, TummyTime } from "@/domain/types";
import { useT } from "@/state/settings";
import { Button, Choice, TextField } from "@/ui/controls";
import type { EntryKind, FieldsProps } from "@/ui/EntryScreen";
import {
  BottleIcon,
  BreastIcon,
  ChangeKindIcon,
  DiaperIcon,
  DurationIcon,
  MoonIcon,
  NoteIcon,
  PlusIcon,
  SleepIcon,
  SunIcon,
  TummyIcon,
} from "@/ui/icons";
import { StoolColorField } from "@/ui/StoolColorField";
import { space } from "@/ui/theme";
import { WhenField } from "@/ui/WhenField";

export const FEED: EntryKind<Feed, FeedDraft> = {
  newTitle: "addFeed",
  editTitle: "feed",
  color: "feed",
  Icon: BottleIcon,
  rows: (log) => log.feeds,
  create: (seed, log) => ({
    row: startBreastFeed({ ...seed, side: "left" }),
    draft: pastFeedDraft(log.feeds, seed.nowIso),
  }),
  toDraft: feedDraft,
  apply: (row, draft, nowIso, isNew) =>
    isNew || row.endedAt ? applyFeedDraft(row, draft, nowIso, isNew) : applyRunningFeedDraft(row, draft, nowIso),
  toWrite: (row) => ({ kind: "feed", row }),
  Fields: FeedFields,
};

export const SLEEP: EntryKind<Sleep, SleepDraft> = {
  newTitle: "addSleep",
  editTitle: "sleep",
  color: "sleep",
  Icon: SleepIcon,
  rows: (log) => log.sleeps,
  create: (seed) => {
    const row = { ...startSleep(seed), endedAt: seed.nowIso };
    return { row, draft: sleepDraft(row) };
  },
  toDraft: sleepDraft,
  apply: (row, draft, nowIso) =>
    row.endedAt ? applySleepDraft(row, draft, nowIso) : applyRunningSleepDraft(row, draft, nowIso),
  toWrite: (row) => ({ kind: "sleep", row }),
  Fields: SleepFields,
};

export const TUMMY: EntryKind<TummyTime, TummyDraft> = {
  newTitle: "addTummy",
  editTitle: "tummyTime",
  color: "tummy",
  Icon: TummyIcon,
  rows: (log) => log.tummies,
  create: (seed) => {
    const row = finishedTummy(seed, QUICK_MINUTES[1]);
    return { row, draft: tummyDraft(row) };
  },
  toDraft: tummyDraft,
  apply: (row, draft, nowIso) =>
    row.endedAt ? applyTummyDraft(row, draft, nowIso) : applyRunningTummyDraft(row, draft, nowIso),
  toWrite: (row) => ({ kind: "tummy", row }),
  Fields: TummyFields,
};

export const DIAPER: EntryKind<Diaper, DiaperDraft> = {
  newTitle: "addChange",
  editTitle: "change",
  color: "change",
  Icon: DiaperIcon,
  rows: (log) => log.diapers,
  create: (seed) => {
    const row = createDiaper({ ...seed, kind: "pee" });
    return { row, draft: diaperDraft(row) };
  },
  toDraft: diaperDraft,
  apply: applyDiaperDraft,
  toWrite: (row) => ({ kind: "diaper", row }),
  Fields: DiaperFields,
};

function FeedFields({ draft, change, running }: FieldsProps<FeedDraft>) {
  const t = useT();
  return (
    <>
      {running ? null : (
        <Choice
          label={t("feed")}
          value={draft.kind}
          onChange={(kind) => change({ kind })}
          options={[
            { value: "breast", label: t("breast"), icon: (color) => <BreastIcon color={color} size={20} /> },
            { value: "bottle", label: t("bottle"), icon: (color) => <BottleIcon color={color} size={20} /> },
          ]}
        />
      )}
      <WhenField label={t("started")} value={draft.start} onChange={(start) => change({ start })} />
      {draft.kind === "bottle" ? (
        <BottleFields draft={draft} change={change} running={running} />
      ) : running ? null : (
        <BreastFields draft={draft} change={change} />
      )}
      <TextField Icon={NoteIcon} label={t("note")} value={draft.note} onChangeText={(note) => change({ note })} />
    </>
  );
}

function BreastFields({ draft, change }: Omit<FieldsProps<FeedDraft>, "running">) {
  const t = useT();
  const minutes = (text: string) => text.replace(/\D/g, "").slice(0, 3);
  return (
    <View style={styles.pair}>
      <View style={styles.half}>
        <TextField
          Icon={DurationIcon}
          label={t("leftMinutes")}
          value={draft.leftMin}
          keyboardType="number-pad"
          onChangeText={(text) => change({ leftMin: minutes(text) })}
        />
      </View>
      <View style={styles.half}>
        <TextField
          Icon={DurationIcon}
          label={t("rightMinutes")}
          value={draft.rightMin}
          keyboardType="number-pad"
          onChangeText={(text) => change({ rightMin: minutes(text) })}
        />
      </View>
    </View>
  );
}

function BottleFields({ draft, change, running }: FieldsProps<FeedDraft>) {
  const t = useT();
  return (
    <>
      {running ? null : draft.end ? (
        <WhenField label={t("ended")} value={draft.end} onChange={(end) => change({ end })} />
      ) : (
        <Button label={t("addEnd")} icon={(color) => <PlusIcon color={color} size={20} />} onPress={() => change({ end: draft.start })} />
      )}
      <TextField
        Icon={BottleIcon}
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

function SleepFields({ draft, change, running }: FieldsProps<SleepDraft>) {
  const t = useT();
  return (
    <>
      <WhenField Icon={MoonIcon} label={t("fellAsleep")} value={draft.start} onChange={(start) => change({ start })} />
      {running ? null : <WhenField Icon={SunIcon} label={t("woke")} value={draft.end} onChange={(end) => change({ end })} />}
    </>
  );
}

function TummyFields({ draft, change, running }: FieldsProps<TummyDraft>) {
  const t = useT();
  return (
    <>
      <WhenField label={t("started")} value={draft.start} onChange={(start) => change({ start })} />
      {running ? null : (
        <TextField
          Icon={DurationIcon}
          label={t("minutes")}
          value={draft.minutes}
          keyboardType="number-pad"
          onChangeText={(text) => change({ minutes: text.replace(/\D/g, "").slice(0, 3) })}
        />
      )}
      <TextField Icon={NoteIcon} label={t("note")} value={draft.note} onChangeText={(note) => change({ note })} />
    </>
  );
}

function DiaperFields({ draft, change }: FieldsProps<DiaperDraft>) {
  const t = useT();
  return (
    <>
      <Choice
        label={t("change")}
        color="change"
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
      <TextField Icon={NoteIcon} label={t("note")} value={draft.note} onChangeText={(note) => change({ note })} />
    </>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: "row", gap: space.s },
  half: { flex: 1 },
});

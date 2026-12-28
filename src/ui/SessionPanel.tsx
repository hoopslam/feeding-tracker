import { useState } from "react";

import { isoToLocalParts, pickedStartIso } from "@/domain/dates";
import { sideTotalsMs } from "@/domain/feeds";
import type { Session } from "@/domain/session";
import { nextStamp } from "@/domain/stamp";
import type { Feed } from "@/domain/types";
import { formatSpan } from "@/i18n/format";
import { useActions } from "@/state/actions";
import { useLogStore } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { Button, Choice, Problem } from "@/ui/controls";
import { Card } from "@/ui/layout";
import { NowCard } from "@/ui/NowCard";
import { Text } from "@/ui/text";
import { useMinute } from "@/ui/useNow";
import { WhenField, type When } from "@/ui/WhenField";

/** Everything about a running session, including the parts Home leaves out: its start and contents. */
export function SessionPanel({ session }: { session: Session }) {
  const actions = useActions();
  const t = useT();
  const entry =
    session.kind === "feed"
      ? ({ kind: "feed", row: session.row } as const)
      : ({ kind: "sleep", row: session.row } as const);
  return (
    <>
      <NowCard session={session} />
      <Card>
        <StartField session={session} />
        {session.kind === "feed" && session.row.kind === "bottle" ? <Contents feed={session.row} /> : null}
        {session.kind === "feed" && session.row.kind === "breast" ? <SideTotals feed={session.row} /> : null}
      </Card>
      <Button kind="danger" label={t("deleteEntry")} onPress={() => void actions.remove(entry)} />
    </>
  );
}

function StartField({ session }: { session: Session }) {
  const actions = useActions();
  const t = useT();
  const [rejected, setRejected] = useState(false);

  const move = async ({ date, time }: When) => {
    const startedAt = pickedStartIso(date, time, new Date().toISOString());
    setRejected(!(await actions.moveStart(session, startedAt)));
  };

  return (
    <>
      <WhenField label={t("started")} value={isoToLocalParts(session.row.startedAt)} onChange={(when) => void move(when)} />
      <Problem text={rejected ? t("invalidStart") : null} />
    </>
  );
}

function Contents({ feed }: { feed: Feed }) {
  const store = useLogStore();
  const actions = useActions();
  const t = useT();
  return (
    <Choice
      label={t("contents")}
      value={feed.bottleContents}
      onChange={(bottleContents) =>
        void actions.attempt(() =>
          store.commit([
            { kind: "feed", row: { ...feed, bottleContents, updatedAt: nextStamp(feed.updatedAt, new Date().toISOString()) } },
          ]),
        )
      }
      options={[
        { value: "formula", label: t("formula") },
        { value: "breast_milk", label: t("breastMilk") },
      ]}
    />
  );
}

function SideTotals({ feed }: { feed: Feed }) {
  const { locale } = useSettings();
  const t = useT();
  const totals = sideTotalsMs(feed, useMinute());
  return (
    <Text variant="strong">
      {t("left")} {formatSpan(totals.left, locale)} · {t("right")} {formatSpan(totals.right, locale)}
    </Text>
  );
}

import { useLocalSearchParams } from "expo-router";

import { useLog } from "@/state/log";
import { useT } from "@/state/settings";
import { Body, NavBar, Screen } from "@/ui/layout";
import { MeasureForm } from "@/ui/MeasureForm";
import { HEIGHT, WEIGHT, type MeasureEntry, type MeasureKind } from "@/ui/measureKinds";
import { Muted } from "@/ui/text";

/** `/measure/weight/<id>` and `/measure/height/<id>`. The id `new` adds one. */
export default function MeasureEntryScreen() {
  const { kind } = useLocalSearchParams<{ kind: string }>();
  return kind === "height" ? <Entry kind={HEIGHT} /> : <Entry kind={WEIGHT} />;
}

function Entry<Row extends MeasureEntry>({ kind }: { kind: MeasureKind<Row> }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const row = kind.rows(useLog()).find((item) => item.id === id) ?? null;
  const isNew = id === "new";
  return (
    <Screen>
      <NavBar title={t(isNew ? kind.add : kind.title)} />
      <Body>
        {row || isNew ? <MeasureForm kind={kind} row={row} /> : <Muted>{t("missingEntry")}</Muted>}
        <Muted>{t("disclaimer")}</Muted>
      </Body>
    </Screen>
  );
}

import type { ComponentType } from "react";
import { StyleSheet, View } from "react-native";

import { nextFeed, todayAndUsual, usesBottles } from "@/domain/insights";
import type { Baby } from "@/domain/types";
import { formatClock, formatNumber, formatSpan } from "@/i18n/format";
import { useLog } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { folderFill, folderMuted } from "@/ui/FolderTabs";
import { BottleIcon, BreastIcon, ClockIcon, DiaperIcon, SleepIcon, TummyIcon, type IconProps } from "@/ui/icons";
import { Section } from "@/ui/layout";
import { Muted, Text } from "@/ui/text";
import { radius, space, useColors } from "@/ui/theme";
import { useMinute } from "@/ui/useNow";
import { useWeek } from "@/ui/useWeek";

/** Today in a few large numbers, each against what is usual by this time of day. */
export function TodayCard({ baby }: { baby: Baby }) {
  const log = useLog();
  const { locale, trackSleep, trackTummy } = useSettings();
  const t = useT();
  const now = useMinute();
  const { today, usual } = todayAndUsual(log, now, baby.birthDate);
  const span = (ms: number) => formatSpan(ms, locale);
  const ml = (value: number) => `${Math.round(value)} ml`;
  /** An average to the nearest ten, because bottles are. */
  const aboutMl = (value: number) => ml(Math.round(value / 10) * 10);
  const count = (value: number) => formatNumber(Math.round(value));
  return (
    <Section title={t("todaySoFar")}>
      {Object.values(usual).some((value) => value != null) ? <Muted>{t("usualHint")}</Muted> : null}
      <NextFeed baby={baby} />
      <View style={styles.tiles}>
        <Tile kind="feed" Icon={BottleIcon} label={t("feedsToday")} today={today.feeds} usual={usual.feeds} format={count} />
        {usesBottles(log, now) ? (
          <Tile kind="feed" Icon={BottleIcon} label={t("bottle")} today={today.bottleMl} usual={usual.bottleMl} format={ml} formatUsual={aboutMl} />
        ) : (
          <Tile kind="feed" Icon={BreastIcon} label={t("nursing")} today={today.breastMs} usual={usual.breastMs} format={span} />
        )}
        <Tile
          kind="change"
          Icon={DiaperIcon}
          label={t("chartChanges")}
          detail={t("wetAndDirty", { wet: today.wet, dirty: today.dirty })}
          today={today.changes}
          usual={usual.changes}
          format={count}
        />
        {trackSleep ? (
          <Tile kind="sleep" Icon={SleepIcon} label={t("sleep")} today={today.sleepMs} usual={usual.sleepMs} format={span} />
        ) : null}
        {trackTummy ? (
          <Tile kind="tummy" Icon={TummyIcon} label={t("tummyTime")} today={today.tummyMs} usual={usual.tummyMs} format={span} />
        ) : null}
      </View>
    </Section>
  );
}

/** When the next feed is likely, from the usual gap. Once that has passed, only the gap itself. */
function NextFeed({ baby }: { baby: Baby }) {
  const log = useLog();
  const { locale } = useSettings();
  const colors = useColors();
  const t = useT();
  const now = useMinute();
  const gap = useWeek(baby).stats.feedGapMs;
  const next = nextFeed(log, gap);
  if (!next || gap == null) return null;
  const usual = formatSpan(gap, locale);
  const ahead = next.at > now;
  return (
    <View accessible style={[styles.next, { backgroundColor: folderFill(colors, "feed") }]}>
      <ClockIcon color={colors.feedText} size={28} />
      <View style={styles.fill}>
        <Text variant="label" tone="feedText">
          {t("nextFeed")}
        </Text>
        <Text variant="title" tabular>
          {ahead ? t("nextFeedAt", { time: formatClock(new Date(next.at).toISOString(), locale) }) : t("feedEvery", { gap: usual })}
        </Text>
        <Text variant="small" tone={folderMuted("feed")}>
          {ahead ? t("nextFeedWhy", { gap: usual }) : t("feedEveryWhy", { gap: formatSpan(now - next.lastAt, locale) })}
        </Text>
      </View>
    </View>
  );
}

function Tile({
  kind,
  Icon,
  label,
  detail,
  today,
  usual,
  format,
  formatUsual = format,
}: {
  kind: "feed" | "change" | "sleep" | "tummy";
  Icon: ComponentType<IconProps>;
  label: string;
  detail?: string;
  today: number;
  usual: number | null;
  format: (value: number) => string;
  formatUsual?: (value: number) => string;
}) {
  const colors = useColors();
  const t = useT();
  const muted = folderMuted(kind);
  const most = Math.max(today, usual ?? 0);
  const compared = usual == null ? null : t("usuallyByNow", { amount: formatUsual(usual) });
  return (
    <View
      accessible
      accessibilityLabel={[`${label}: ${format(today)}`, detail, compared].filter(Boolean).join(". ")}
      style={[styles.tile, { backgroundColor: folderFill(colors, kind) }]}
    >
      <View style={styles.label}>
        <Icon color={colors[`${kind}Text`]} size={18} />
        <Text variant="label" tone={`${kind}Text`} numberOfLines={1}>
          {label}
        </Text>
      </View>
      <Text variant="title" tabular numberOfLines={1} adjustsFontSizeToFit>
        {format(today)}
      </Text>
      {usual != null && most > 0 ? (
        // The bar is today. The line across it is the usual amount.
        <View style={[styles.meter, { backgroundColor: colors.border }]}>
          <View style={[styles.bar, { width: `${(today / most) * 100}%`, backgroundColor: colors[`${kind}Mark`] }]} />
          <View style={[styles.usual, { left: `${(usual / most) * 98}%`, backgroundColor: colors.text }]} />
        </View>
      ) : null}
      <View>
        {compared ? (
          <Text variant="small" tone={muted}>
            {compared}
          </Text>
        ) : null}
        {detail ? (
          <Text variant="small" tone={muted}>
            {detail}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  next: { flexDirection: "row", alignItems: "center", gap: space.m, borderRadius: radius.card, padding: space.l },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: space.s },
  tile: { flexGrow: 1, flexBasis: "45%", borderRadius: radius.card, padding: space.m, gap: space.xs },
  label: { flexDirection: "row", alignItems: "center", gap: 6 },
  meter: { height: 8, borderRadius: radius.round, marginVertical: space.xs },
  bar: { height: 8, borderRadius: radius.round },
  usual: { position: "absolute", top: -3, width: 2, height: 14, borderRadius: 1 },
});

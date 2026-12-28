import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";

import { useAccount, useAccountActions } from "@/state/account";
import { useT } from "@/state/settings";
import { clearPendingInvite, pendingInvite, rememberInvite } from "@/sync/engine";
import { Button, Problem, TextField } from "@/ui/controls";
import { Body, Card, NavBar, Screen } from "@/ui/layout";
import { SignInForm } from "@/ui/SignInForm";
import { Muted, Text } from "@/ui/text";
import { useGoBack } from "@/ui/useGoBack";
import { useSave } from "@/ui/useSave";

const MAX_CODE_LENGTH = 8;
/** Codes from older versions of the app have six characters and still work. */
const CODE_LENGTHS = [6, MAX_CODE_LENGTH];

/**
 * Joins a partner's log. An invite link only fills in the code: joining changes which log
 * this phone shows, so it waits for a tap.
 */
export default function JoinScreen() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  // A new link replaces what was typed for the last one.
  return <Join key={code} linkedCode={code ?? null} />;
}

function Join({ linkedCode }: { linkedCode: string | null }) {
  const { signedIn } = useAccount();
  const { joinHousehold } = useAccountActions();
  const router = useRouter();
  const goBack = useGoBack();
  const t = useT();
  /** Null until something is typed, so the invite can fill the field. */
  const [typed, setTyped] = useState<string | null>(null);
  const [remembered, setRemembered] = useState<string | null>(null);
  const { save: join, saving: joining, failed } = useSave();
  const code = typed ?? linkedCode ?? remembered ?? "";
  const complete = CODE_LENGTHS.includes(code.length);

  // Signing in can leave the app for the email link, so the code has to survive that.
  useEffect(() => {
    let left = false;
    const restored = linkedCode
      ? rememberInvite(linkedCode)
      : pendingInvite().then((saved) => {
          if (!left) setRemembered(saved);
        });
    restored.catch(() => undefined);
    return () => {
      left = true;
    };
  }, [linkedCode]);

  const change = (text: string) => {
    const next = text.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, MAX_CODE_LENGTH);
    setTyped(next);
    if (CODE_LENGTHS.includes(next.length)) rememberInvite(next).catch(() => undefined);
  };

  return (
    <Screen>
      <NavBar title={t("joinLog")} />
      <Body>
        <TextField
          label={t("inviteCode")}
          hint={t("inviteCodeHint")}
          value={code}
          onChangeText={change}
          autoCapitalize="characters"
          placeholder="ABCD2345"
        />
        <Card>
          <Text variant="strong">{t("joinEffectTitle")}</Text>
          <Muted>{t("joinEffect")}</Muted>
        </Card>
        {signedIn ? (
          <Button
            kind="primary"
            label={t("join")}
            disabled={!complete}
            busy={joining}
            onPress={() => void join(() => joinHousehold(code)).then((joined) => joined && router.replace("/"))}
          />
        ) : (
          <>
            <Text variant="heading" accessibilityRole="header">
              {t("signInToJoin")}
            </Text>
            <SignInForm />
          </>
        )}
        <Problem text={failed ? t("joinFailed") : null} />
        <Button
          label={t("notNow")}
          onPress={() => {
            clearPendingInvite().catch(() => undefined);
            goBack();
          }}
        />
      </Body>
    </Screen>
  );
}

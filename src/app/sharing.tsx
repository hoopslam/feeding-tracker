import { useAccount } from "@/state/account";
import { useT } from "@/state/settings";
import { Body, NavBar, Screen, Section } from "@/ui/layout";
import { Muted } from "@/ui/text";
import { HouseholdSection } from "@/ui/HouseholdSection";
import { SignInForm } from "@/ui/SignInForm";
import { SyncSection } from "@/ui/SyncSection";

/** Who sees this log, and whether they are up to date. */
export default function SharingScreen() {
  const { signedIn } = useAccount();
  const t = useT();
  return (
    <Screen>
      <NavBar title={t("sharing")} />
      <Body>
        <SyncSection />
        {signedIn ? (
          <HouseholdSection />
        ) : (
          <Section title={t("signIn")}>
            <Muted>{t("signInHint")}</Muted>
            <SignInForm />
          </Section>
        )}
      </Body>
    </Screen>
  );
}

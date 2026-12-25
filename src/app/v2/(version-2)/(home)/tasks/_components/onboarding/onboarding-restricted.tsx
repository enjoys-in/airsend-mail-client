import { useNavigate } from "../../_lib/navigation";
import { useTranslation } from "react-i18next";
import { AuthPage } from "../auth/auth-page";
import { Button } from "../ui/button";

export function OnboardingRestricted() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <AuthPage
      title={t("auth:onboarding.restrictedTitle")}
      description={t("auth:onboarding.restrictedSubtitle")}
    >
      <Button
        size="lg"
        variant="outline"
        className="w-full"
        onClick={() => navigate({ to: "/invitations" })}
      >
        {t("auth:onboarding.restrictedCheckInvitations")}
      </Button>
    </AuthPage>
  );
}

"use client";

import { RouteGuard } from "../../_components/common/route-guard";
import { redirect } from "../../_lib/navigation";
import { useTranslation } from "react-i18next";
import { OnboardingFlow } from "../../_components/onboarding/onboarding-flow";
import PageTitle from "../../_components/page-title";
import getWorkspaces from "../../_fetchers/workspace/get-workspaces";
import { handleUnauthorized, isUnauthorizedError } from "../../_lib/http-error";

// Onboarding is only for users without a workspace.
async function checkNoWorkspace() {
  let hasWorkspace = false;
  try {
    hasWorkspace = (await getWorkspaces()).length > 0;
  } catch (error) {
    if (isUnauthorizedError(error)) {
      handleUnauthorized();
      return;
    }
    throw error;
  }
  if (hasWorkspace) {
    throw redirect({ to: "/dashboard" });
  }
}

function OnboardingView() {
  const { t } = useTranslation();
  return (
    <>
      <PageTitle title={t("auth:onboarding.pageTitle")} />
      <OnboardingFlow />
    </>
  );
}

export default function OnboardingPage() {
  return (
    <RouteGuard check={checkNoWorkspace}>
      <OnboardingView />
    </RouteGuard>
  );
}

import { BillingPortalRow } from "./billing-portal-row";
import { FoundingFreeRow } from "./founding-free-row";
import { SubscriptionPlanRow } from "./subscription-plan-row";
import { TrialStatusRow } from "./trial-status-row";
import { SettingsCard } from "../settings/settings-card";
import type { GetBillingResponse } from "../../_fetchers/billing/get-billing";

type CurrentPlanCardProps = {
  billing: GetBillingResponse;
  workspaceId: string | undefined;
  canManage: boolean;
  onChoosePlan: () => void;
};

export function CurrentPlanCard({
  billing,
  workspaceId,
  canManage,
  onChoosePlan,
}: CurrentPlanCardProps) {
  if (billing.foundingFree) {
    return (
      <SettingsCard>
        <FoundingFreeRow />
      </SettingsCard>
    );
  }

  if (billing.plan && billing.status) {
    return (
      <SettingsCard>
        <SubscriptionPlanRow billing={billing} />
        <BillingPortalRow
          workspaceId={workspaceId}
          hasCustomer={billing.hasCustomer}
          canManage={canManage}
        />
      </SettingsCard>
    );
  }

  return (
    <SettingsCard>
      <TrialStatusRow billing={billing} onChoosePlan={onChoosePlan} />
    </SettingsCard>
  );
}

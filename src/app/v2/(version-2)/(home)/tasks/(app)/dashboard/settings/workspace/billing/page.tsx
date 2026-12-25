"use client";

import { useValidatedSearch, useNavigate } from "../../../../../_lib/navigation";
import { BillingSettingsPage } from "../../../../../_components/billing/billing-settings-page";

const validateSearch = (search: Record<string, unknown>) => ({
  checkout: typeof search.checkout === "string" ? search.checkout : undefined,
});

export default function RouteComponent() {
  const { checkout } = useValidatedSearch(validateSearch);
  const navigate = useNavigate();

  return (
    <BillingSettingsPage
      checkout={checkout}
      onDismissCheckout={() =>
        navigate({ search: { checkout: undefined }, replace: true })
      }
    />
  );
}

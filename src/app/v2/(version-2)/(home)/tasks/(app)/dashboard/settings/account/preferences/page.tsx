"use client";

import { RouteGuard, type RouteGuardContext } from "../../../../../_components/common/route-guard";
import { PreferencesPage } from "../../../../../_components/settings/preferences/preferences-page";
import { prefetchManagedProfileFields } from "../../../../../_hooks/queries/user/prefetch-managed-profile-fields";

function loadProfileFields(context: RouteGuardContext) {
  return prefetchManagedProfileFields(context.queryClient, context.session?.user.id);
}

export default function PreferencesSettingsPage() {
  return (
    <RouteGuard check={loadProfileFields}>
      <PreferencesPage />
    </RouteGuard>
  );
}

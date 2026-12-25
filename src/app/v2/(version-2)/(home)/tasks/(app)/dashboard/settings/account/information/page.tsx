"use client";

import { RouteGuard, type RouteGuardContext } from "../../../../../_components/common/route-guard";
import { ProfilePage } from "../../../../../_components/settings/profile/profile-page";
import { prefetchManagedProfileFields } from "../../../../../_hooks/queries/user/prefetch-managed-profile-fields";

function loadProfileFields(context: RouteGuardContext) {
  return prefetchManagedProfileFields(context.queryClient, context.session?.user.id);
}

export default function InformationPage() {
  return (
    <RouteGuard check={loadProfileFields}>
      <ProfilePage />
    </RouteGuard>
  );
}

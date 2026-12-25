"use client";

import { RouteGuard, type RouteGuardContext } from "@tasks/_components/common/route-guard";
import { ProfilePage } from "@tasks/_components/settings/profile/profile-page";
import { prefetchManagedProfileFields } from "@tasks/_hooks/queries/user/prefetch-managed-profile-fields";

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

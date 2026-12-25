"use client";

import { RouteGuard, type RouteGuardContext } from "../../_components/common/route-guard";
import { ProfileSetupFlow } from "../../_components/profile-setup/profile-setup-flow";
import { redirect } from "../../_lib/navigation";

// Profile setup is only for users who haven't set a name yet.
function checkNeedsProfile(context: RouteGuardContext) {
  if (context.user?.name) {
    throw redirect({ to: "/dashboard" });
  }
}

export default function ProfileSetupPage() {
  return (
    <RouteGuard check={checkNeedsProfile}>
      <ProfileSetupFlow />
    </RouteGuard>
  );
}

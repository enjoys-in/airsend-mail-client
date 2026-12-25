"use client";

import type { ReactNode } from "react";
import { getAdminPageRedirect } from "../../../../_components/admin/admin-page-access";
import { RouteGuard, type RouteGuardContext } from "../../../../_components/common/route-guard";
import { adminAccessQueryOptions } from "../../../../_hooks/queries/admin/use-admin-access";
import { redirect, useLocation } from "../../../../_lib/navigation";

// Sends each admin page to one the user's permissions allow (checked again on every admin page).
async function checkAdminAccess(context: RouteGuardContext) {
  const userId = context.session?.user.id;
  if (!userId) {
    throw redirect({ to: "/dashboard/settings/account/information" });
  }

  const permissions = await context.queryClient.ensureQueryData(
    adminAccessQueryOptions(userId),
  );

  const to = getAdminPageRedirect(context.location.pathname, permissions);
  if (to) {
    throw redirect({ to, replace: true });
  }
}

export default function AdminSettingsLayout({ children }: { children: ReactNode }) {
  const pathname = useLocation({ select: (location) => location.pathname });
  return (
    <RouteGuard check={checkAdminAccess} runKey={pathname}>
      {children}
    </RouteGuard>
  );
}

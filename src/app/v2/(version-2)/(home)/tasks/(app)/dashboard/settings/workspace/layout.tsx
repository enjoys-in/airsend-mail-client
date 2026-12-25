"use client";

import type { ReactNode } from "react";
import { RouteGuard, type RouteGuardContext } from "../../../../_components/common/route-guard";
import getWorkspaces from "../../../../_fetchers/workspace/get-workspaces";
import { authClient } from "../../../../_lib/auth-client";
import { redirect } from "../../../../_lib/navigation";
import type Workspace from "../../../../_types/workspace";

// Settings pages live outside `/dashboard/workspace/$workspaceId`, so they
// have no route param to identify "which workspace". They rely on the
// session's active organization. A user who deep-links here (or refreshes)
// before ever visiting a workspace dashboard would otherwise see an empty
// sidebar ("WS / Roles.Undefined") and a stuck "Loading…", so pick the first
// workspace as active so the layout has something to render.
async function ensureActiveWorkspace(context: RouteGuardContext) {
  const session = context.session;
  if (!session) return; // the signed-in layout always provides one
  if (session.session?.activeOrganizationId) return;

  let workspaces: Workspace[] = [];
  try {
    workspaces = await getWorkspaces();
  } catch (error) {
    if (process.env.NODE_ENV !== "production") console.warn("getWorkspaces failed", error);
    throw redirect({ to: "/onboarding" });
  }
  if (workspaces.length === 0) {
    throw redirect({ to: "/onboarding" });
  }

  await authClient.organization.setActive({
    organizationId: workspaces[0].id,
  });
}

export default function WorkspaceSettingsLayout({ children }: { children: ReactNode }) {
  return <RouteGuard check={ensureActiveWorkspace}>{children}</RouteGuard>;
}

"use client";

import { useState } from "react";
import { type RouteGuardContext, RouteGuard } from "../../_components/common/route-guard";
import { useStoredScope } from "../../_components/providers/stored-scope";
import { redirect } from "../../_lib/navigation";
import { getPendingInvitations } from "../../_fetchers/invitation/get-pending-invitations";
import getWorkspaces from "../../_fetchers/workspace/get-workspaces";
import { authClient } from "../../_lib/auth-client";
import { handleUnauthorized, isUnauthorizedError } from "../../_lib/http-error";
import { rememberedWorkspaceId } from "../../_lib/stored-scope";
import { peekStoredScope } from "../../_lib/stored-scope-store";
import type Workspace from "../../_types/workspace";

// Opens the active workspace (or the first one), the pending invitations, or onboarding.
async function openDashboard(context: RouteGuardContext) {
  let workspaces: Workspace[];
  let invitations: Awaited<ReturnType<typeof getPendingInvitations>>;
  try {
    [workspaces, invitations] = await Promise.all([
      getWorkspaces(),
      getPendingInvitations(),
    ]);
  } catch (error) {
    if (isUnauthorizedError(error)) {
      handleUnauthorized();
      return;
    }
    throw error;
  }

  if (invitations && invitations.length > 0 && !workspaces.length) {
    throw redirect({ to: "/invitations" });
  }

  // The session the authenticated layout already holds; no second get-session request.
  const activeWorkspaceId = context.session?.session?.activeOrganizationId;

  if (workspaces && workspaces.length > 0) {
    if (
      activeWorkspaceId &&
      workspaces.some((ws) => ws.id === activeWorkspaceId)
    ) {
      throw redirect({
        to: "/dashboard/workspace/$workspaceId",
        params: { workspaceId: activeWorkspaceId },
      });
    }

    const firstWorkspace = workspaces[0];

    authClient.organization.setActive({
      organizationId: firstWorkspace.id,
    });

    throw redirect({
      to: "/dashboard/workspace/$workspaceId",
      params: { workspaceId: firstWorkspace.id },
    });
  }
  throw redirect({ to: "/onboarding" });
}

// The workspace opened last on this device: go straight there instead of waiting for the session and the workspace
// and invitation lookups. The workspace layout corrects it if the fresh workspace list disagrees.
function openRememberedWorkspace(workspaceId: string) {
  return () => {
    throw redirect({
      to: "/dashboard/workspace/$workspaceId",
      params: { workspaceId },
    });
  };
}

export default function DashboardPage() {
  const { account } = useStoredScope();
  // The latest stored copy (the workspace layout may just have corrected it), read once per visit of the page.
  const [remembered] = useState(() => rememberedWorkspaceId(peekStoredScope(account)));
  if (remembered) {
    return (
      <RouteGuard check={openRememberedWorkspace(remembered)} waitForSession={false}>
        {null}
      </RouteGuard>
    );
  }
  return <RouteGuard check={openDashboard}>{null}</RouteGuard>;
}

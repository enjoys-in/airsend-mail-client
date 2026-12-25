"use client";

import { useEffect } from "react";
import { useStoredScope } from "../_components/providers/stored-scope";
import { authClient } from "../_lib/auth-client";
import { useNavigate } from "../_lib/navigation";
import { forgetWorkspace } from "../_lib/stored-scope";
import { peekStoredScope, rememberWorkspace, saveStoredScope } from "../_lib/stored-scope-store";

/**
 * Remembers the workspace on screen, so the next `/dashboard` opens it without the lookups. When the fresh workspace
 * list no longer has a workspace that was opened from the stored copy, the stored copy forgets it and `/dashboard`
 * picks again the usual way.
 */
export function useRememberWorkspace(workspaceId: string) {
  const { account } = useStoredScope();
  const { data: workspaces, isPending } = authClient.useListOrganizations();
  const navigate = useNavigate();

  useEffect(() => {
    if (!account || !workspaceId || isPending || !workspaces) return;
    if (workspaces.some((w) => w.id === workspaceId)) {
      rememberWorkspace(account, workspaceId);
      return;
    }
    const stored = peekStoredScope(account);
    const wasRemembered =
      !!stored &&
      (stored.activeWorkspaceId === workspaceId || stored.lastWorkspaceId === workspaceId);
    if (!stored || !wasRemembered) return;
    saveStoredScope(forgetWorkspace(stored, workspaceId));
    void navigate({ to: "/dashboard", replace: true });
  }, [account, workspaceId, workspaces, isPending, navigate]);
}

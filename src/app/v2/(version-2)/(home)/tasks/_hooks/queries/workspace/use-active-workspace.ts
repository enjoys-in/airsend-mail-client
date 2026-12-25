import { useStoredScope } from "../../../_components/providers/stored-scope";
import { useParams } from "../../../_lib/navigation";
import { authClient } from "../../../_lib/auth-client";
import { latestStoredScope } from "../../../_lib/stored-scope-store";
import { storedWorkspaceStub } from "../../../_lib/stored-workspace";
import type { ActiveWorkspace } from "../../../_types/workspace";

function useActiveWorkspace() {
  const { data: activeOrganization, error, isPending: isActivePending } =
    authClient.useActiveOrganization();
  const { data: organizations, isPending: isOrganizationsPending } =
    authClient.useListOrganizations();
  const { account, scope } = useStoredScope();
  const { workspaceId } = useParams({
    strict: false,
    select: (params) => ({
      workspaceId:
        "workspaceId" in params && typeof params.workspaceId === "string"
          ? params.workspaceId
          : undefined,
    }),
  });

  const workspaceFromRoute = workspaceId
    ? organizations?.find((organization) => organization.id === workspaceId)
    : undefined;
  // Until the workspace list and the active workspace answer, the stored copy names the workspace, so the shell,
  // sidebar and pages render at once on a return visit.
  const fromStorage =
    !workspaceFromRoute && !activeOrganization && (isOrganizationsPending || isActivePending)
      ? (storedWorkspaceStub(latestStoredScope(account, scope), workspaceId) as
          | ActiveWorkspace
          | undefined)
      : undefined;
  const workspace = workspaceFromRoute ?? activeOrganization ?? fromStorage;
  const isLoading =
    (!!workspaceId && isOrganizationsPending && !workspaceFromRoute && !fromStorage) ||
    (!workspace && !error);

  return {
    data: workspace,
    error,
    isLoading,
    isError: !!error,
  };
}

export default useActiveWorkspace;

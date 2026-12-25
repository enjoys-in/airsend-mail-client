import { useStoredScope } from "../../../_components/providers/stored-scope";
import { authClient } from "../../../_lib/auth-client";
import { latestStoredScope } from "../../../_lib/stored-scope-store";
import { toWorkspaceStub } from "../../../_lib/stored-workspace";

type Organizations = ReturnType<typeof authClient.useListOrganizations>["data"];

function useGetWorkspaces() {
  const {
    data: organizations,
    error,
    isPending,
  } = authClient.useListOrganizations();
  const { account, scope } = useStoredScope();
  // The stored workspace names until the list answers (return visit).
  const stored = isPending && !organizations ? (latestStoredScope(account, scope)) : null;
  const fromStorage = stored?.workspaces.length
    ? (stored.workspaces.map(toWorkspaceStub) as unknown as Organizations)
    : undefined;

  return {
    data: organizations ?? fromStorage,
    error,
    isLoading: isPending && !fromStorage,
    isError: !!error,
  };
}

export default useGetWorkspaces;

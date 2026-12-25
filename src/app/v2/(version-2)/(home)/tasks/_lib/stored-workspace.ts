import type { StoredTasksScope, StoredWorkspace } from "./stored-scope";

// A stored workspace in the shape of better-auth's organization, shown until the workspace list answers. Only id,
// name and slug are known; members, invitations and settings come with the answer.
export function toWorkspaceStub(workspace: StoredWorkspace) {
  return {
    id: workspace.id,
    name: workspace.name,
    slug: workspace.slug ?? "",
    logo: null,
    metadata: null,
    createdAt: new Date(0),
  };
}

export function storedWorkspaceStub(scope: StoredTasksScope | null | undefined, workspaceId: string | null | undefined) {
  if (!scope) return undefined;
  const id = workspaceId ?? scope.activeWorkspaceId;
  const workspace = id ? scope.workspaces.find((w) => w.id === id) : undefined;
  return workspace ? toWorkspaceStub(workspace) : undefined;
}

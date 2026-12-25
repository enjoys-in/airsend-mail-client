import type { AdminWorkspace } from "../../../_fetchers/admin/workspace-types";

export type PendingWorkspaceAction = {
  type: "archive" | "restore" | "delete";
  workspace: AdminWorkspace;
};

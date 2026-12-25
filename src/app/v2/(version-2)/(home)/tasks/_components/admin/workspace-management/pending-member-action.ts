import type { AdminWorkspaceMember } from "../../../_fetchers/admin/workspace-types";

export type PendingMemberAction = {
  type: "transfer" | "remove";
  member: AdminWorkspaceMember;
};

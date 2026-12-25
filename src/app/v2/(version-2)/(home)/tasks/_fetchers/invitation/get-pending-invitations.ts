import { client } from "../../_packages/libs";
import { HttpError } from "../../_lib/http-error";
import type { WorkspaceUserInvitation } from "../../_types/workspace-user";

export async function getPendingInvitations(): Promise<
  WorkspaceUserInvitation[]
> {
  const response = await client.invitation.pending.$get();

  if (!response.ok) {
    throw new HttpError(response.status, "Failed to get pending invitations");
  }

  return response.json();
}

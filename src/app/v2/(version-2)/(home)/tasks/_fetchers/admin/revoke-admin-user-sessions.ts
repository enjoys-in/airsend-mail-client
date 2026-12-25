import { client } from "../../_packages/libs";
import { HttpError } from "../../_lib/http-error";

export async function revokeAdminUserSessions(userId: string) {
  const response = await client.admin.users[":userId"].sessions.$delete({
    param: { userId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

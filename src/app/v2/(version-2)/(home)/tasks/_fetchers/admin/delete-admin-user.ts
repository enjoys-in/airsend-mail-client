import { client } from "../../_packages/libs";
import { HttpError } from "../../_lib/http-error";

export async function deleteAdminUser(userId: string) {
  const response = await client.admin.users[":userId"].$delete({
    param: { userId },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  return response.json();
}

import { client } from "../../_packages/libs";

import { HttpError } from "../../_lib/http-error";

async function deleteNotification(id: string) {
  const response = await client.notification[":id"].$delete({
    param: { id },
  });

  if (!response.ok) {
    throw await HttpError.fromResponse(response);
  }

  const data = await response.json();
  return data;
}

export default deleteNotification;

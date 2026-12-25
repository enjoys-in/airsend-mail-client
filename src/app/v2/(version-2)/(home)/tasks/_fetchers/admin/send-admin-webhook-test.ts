import { client } from "../../_packages/libs";
import { HttpError } from "../../_lib/http-error";

export async function sendAdminWebhookTest(webhookId: string) {
  const response = await client.admin.webhooks[":webhookId"].test.$post({
    param: { webhookId },
  });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

import { client } from "../../_packages/libs";
import { HttpError } from "../../_lib/http-error";

export async function rotateAdminWebhookSecret(webhookId: string) {
  const response = await client.admin.webhooks[":webhookId"][
    "rotate-secret"
  ].$post({ param: { webhookId } });
  if (!response.ok) throw await HttpError.fromResponse(response);
  return response.json();
}

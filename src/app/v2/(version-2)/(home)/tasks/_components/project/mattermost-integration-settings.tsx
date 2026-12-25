import { mattermostChatProvider } from "./integrations/chat-webhook/chat-webhook-providers";
import { ChatWebhookSettings } from "./integrations/chat-webhook/chat-webhook-settings";

export function MattermostIntegrationSettings({
  projectId,
}: {
  projectId: string;
}) {
  return (
    <ChatWebhookSettings
      projectId={projectId}
      provider={mattermostChatProvider}
    />
  );
}

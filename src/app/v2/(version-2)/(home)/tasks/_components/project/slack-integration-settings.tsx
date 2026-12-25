import { slackChatProvider } from "./integrations/chat-webhook/chat-webhook-providers";
import { ChatWebhookSettings } from "./integrations/chat-webhook/chat-webhook-settings";

export function SlackIntegrationSettings({ projectId }: { projectId: string }) {
  return (
    <ChatWebhookSettings projectId={projectId} provider={slackChatProvider} />
  );
}

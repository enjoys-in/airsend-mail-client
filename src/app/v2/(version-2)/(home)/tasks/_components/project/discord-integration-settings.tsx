import { discordChatProvider } from "./integrations/chat-webhook/chat-webhook-providers";
import { ChatWebhookSettings } from "./integrations/chat-webhook/chat-webhook-settings";

export function DiscordIntegrationSettings({
  projectId,
}: {
  projectId: string;
}) {
  return (
    <ChatWebhookSettings projectId={projectId} provider={discordChatProvider} />
  );
}

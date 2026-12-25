import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { IntegrationId } from "../../_components/project/integrations/integration-definitions";
import deleteDiscordIntegration from "../../_fetchers/discord-integration/delete-discord-integration";
import deleteGenericWebhookIntegration from "../../_fetchers/generic-webhook-integration/delete-generic-webhook-integration";
import deleteGiteaIntegration from "../../_fetchers/gitea-integration/delete-gitea-integration";
import deleteGithubIntegration from "../../_fetchers/github-integration/delete-github-integration";
import deleteGitlabIntegration from "../../_fetchers/gitlab-integration/delete-gitlab-integration";
import deleteMattermostIntegration from "../../_fetchers/mattermost-integration/delete-mattermost-integration";
import deleteSlackIntegration from "../../_fetchers/slack-integration/delete-slack-integration";
import deleteTelegramIntegration from "../../_fetchers/telegram-integration/delete-telegram-integration";

const disconnect = {
  github: deleteGithubIntegration,
  gitea: deleteGiteaIntegration,
  gitlab: deleteGitlabIntegration,
  slack: deleteSlackIntegration,
  discord: deleteDiscordIntegration,
  mattermost: deleteMattermostIntegration,
  telegram: deleteTelegramIntegration,
  webhook: deleteGenericWebhookIntegration,
};

export function useDisconnectIntegration(id: IntegrationId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (projectId: string) => {
      await disconnect[id](projectId);
    },
    onSuccess: (_, projectId) => {
      void queryClient.invalidateQueries({
        queryKey: [
          `${id === "webhook" ? "generic-webhook" : id}-integration`,
          projectId,
        ],
      });
    },
  });
}

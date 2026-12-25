import { Webhook } from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { DiscordIcon } from "../../icons/discord-icon";
import { GiteaIcon } from "../../icons/gitea-icon";
import { GithubIcon } from "../../icons/github-icon";
import { GitlabIcon } from "../../icons/gitlab-icon";
import { MattermostIcon } from "../../icons/mattermost-icon";
import { SlackIcon } from "../../icons/slack-icon";
import { TelegramIcon } from "../../icons/telegram-icon";
import { DiscordIntegrationSettings } from "../discord-integration-settings";
import { GenericWebhookIntegrationSettings } from "../generic-webhook-integration-settings";
import { GiteaIntegrationSettings } from "../gitea-integration/gitea-integration-settings";
import { GitHubIntegrationSettings } from "../github-integration/github-integration-settings";
import { GitlabIntegrationSettings } from "../gitlab-integration/gitlab-integration-settings";
import { MattermostIntegrationSettings } from "../mattermost-integration-settings";
import { SlackIntegrationSettings } from "../slack-integration-settings";
import { TelegramIntegrationSettings } from "../telegram-integration-settings";

export type IntegrationId =
  | "github"
  | "gitea"
  | "gitlab"
  | "slack"
  | "discord"
  | "mattermost"
  | "telegram"
  | "webhook";

export type IntegrationDefinition = {
  id: IntegrationId;
  category: "code" | "chat";
  name: string | { key: string };
  descriptionKey: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  iconClassName: string;
  Settings: ComponentType<{ projectId: string }>;
};

export const INTEGRATIONS: IntegrationDefinition[] = [
  {
    id: "github",
    category: "code",
    name: "GitHub",
    descriptionKey: "settings:projectIntegrations.githubSectionSubtitle",
    icon: GithubIcon,
    iconClassName: "text-foreground",
    Settings: GitHubIntegrationSettings,
  },
  {
    id: "gitea",
    category: "code",
    name: "Gitea",
    descriptionKey: "settings:projectIntegrations.giteaSectionSubtitle",
    icon: GiteaIcon,
    iconClassName: "text-[#609926]",
    Settings: GiteaIntegrationSettings,
  },
  {
    id: "gitlab",
    category: "code",
    name: "GitLab",
    descriptionKey: "settings:projectIntegrations.gitlabSectionSubtitle",
    icon: GitlabIcon,
    iconClassName: "text-[#FC6D26]",
    Settings: GitlabIntegrationSettings,
  },
  {
    id: "slack",
    category: "chat",
    name: "Slack",
    descriptionKey: "settings:projectIntegrations.slackSectionSubtitle",
    icon: SlackIcon,
    iconClassName: "",
    Settings: SlackIntegrationSettings,
  },
  {
    id: "discord",
    category: "chat",
    name: "Discord",
    descriptionKey: "settings:projectIntegrations.discordSectionSubtitle",
    icon: DiscordIcon,
    iconClassName: "text-[#5865F2]",
    Settings: DiscordIntegrationSettings,
  },
  {
    id: "mattermost",
    category: "chat",
    name: "Mattermost",
    descriptionKey: "settings:projectIntegrations.mattermostSectionSubtitle",
    icon: MattermostIcon,
    iconClassName: "text-[#0058CC] dark:text-[#5C9DFF]",
    Settings: MattermostIntegrationSettings,
  },
  {
    id: "telegram",
    category: "chat",
    name: "Telegram",
    descriptionKey: "settings:projectIntegrations.telegramSectionSubtitle",
    icon: TelegramIcon,
    iconClassName: "text-[#26A5E4]",
    Settings: TelegramIntegrationSettings,
  },
  {
    id: "webhook",
    category: "chat",
    name: { key: "settings:projectIntegrations.genericWebhookSectionTitle" },
    descriptionKey:
      "settings:projectIntegrations.genericWebhookSectionSubtitle",
    icon: Webhook,
    iconClassName: "text-muted-foreground",
    Settings: GenericWebhookIntegrationSettings,
  },
];

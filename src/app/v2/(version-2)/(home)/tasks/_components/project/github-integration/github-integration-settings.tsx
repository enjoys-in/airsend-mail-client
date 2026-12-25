import { CodeHostingLoadError } from "../code-hosting/code-hosting-load-error";
import { CodeHostingPanelSkeleton } from "../code-hosting/code-hosting-panel-skeleton";
import { GithubConnectedPanel } from "./github-connected-panel";
import { GithubSetupPanel } from "./github-setup-panel";
import { useGithubAppInfo } from "./use-github-app-info";
import useGetGithubIntegration from "../../../_hooks/queries/github-integration/use-get-github-integration";

type GitHubIntegrationSettingsProps = {
  projectId: string;
};

export function GitHubIntegrationSettings({
  projectId,
}: GitHubIntegrationSettingsProps) {
  const {
    data: integration,
    isLoading,
    error,
    refetch,
  } = useGetGithubIntegration(projectId);
  const { data: appInfo } = useGithubAppInfo();

  if (isLoading) return <CodeHostingPanelSkeleton />;
  if (error && !integration)
    return (
      <CodeHostingLoadError error={error} onRetry={() => void refetch()} />
    );
  if (!integration)
    return <GithubSetupPanel projectId={projectId} appInfo={appInfo} />;

  return (
    <GithubConnectedPanel
      projectId={projectId}
      integration={integration}
      appInfo={appInfo}
    />
  );
}

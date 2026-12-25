import { CodeHostingLoadError } from "../code-hosting/code-hosting-load-error";
import { CodeHostingPanelSkeleton } from "../code-hosting/code-hosting-panel-skeleton";
import { GitlabConnectedPanel } from "./gitlab-connected-panel";
import { GitlabSetupPanel } from "./gitlab-setup-panel";
import useGetGitlabIntegration from "../../../_hooks/queries/gitlab-integration/use-get-gitlab-integration";

type GitlabIntegrationSettingsProps = {
  projectId: string;
};

export function GitlabIntegrationSettings({
  projectId,
}: GitlabIntegrationSettingsProps) {
  const {
    data: integration,
    isLoading,
    error,
    refetch,
  } = useGetGitlabIntegration(projectId);

  if (isLoading) return <CodeHostingPanelSkeleton />;
  if (error && !integration)
    return (
      <CodeHostingLoadError error={error} onRetry={() => void refetch()} />
    );
  if (!integration) return <GitlabSetupPanel projectId={projectId} />;

  return (
    <GitlabConnectedPanel projectId={projectId} integration={integration} />
  );
}

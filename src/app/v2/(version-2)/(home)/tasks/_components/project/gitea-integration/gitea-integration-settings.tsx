import { CodeHostingLoadError } from "../code-hosting/code-hosting-load-error";
import { CodeHostingPanelSkeleton } from "../code-hosting/code-hosting-panel-skeleton";
import { GiteaConnectedPanel } from "./gitea-connected-panel";
import { GiteaSetupPanel } from "./gitea-setup-panel";
import useGetGiteaIntegration from "../../../_hooks/queries/gitea-integration/use-get-gitea-integration";

type GiteaIntegrationSettingsProps = {
  projectId: string;
};

export function GiteaIntegrationSettings({
  projectId,
}: GiteaIntegrationSettingsProps) {
  const {
    data: integration,
    isLoading,
    error,
    refetch,
  } = useGetGiteaIntegration(projectId);

  if (isLoading) return <CodeHostingPanelSkeleton />;
  if (error && !integration)
    return (
      <CodeHostingLoadError error={error} onRetry={() => void refetch()} />
    );
  if (!integration) return <GiteaSetupPanel projectId={projectId} />;

  return (
    <GiteaConnectedPanel projectId={projectId} integration={integration} />
  );
}

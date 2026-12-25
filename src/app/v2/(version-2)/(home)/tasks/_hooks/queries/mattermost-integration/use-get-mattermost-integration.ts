import { useQuery } from "@tanstack/react-query";
import getMattermostIntegration from "../../../_fetchers/mattermost-integration/get-mattermost-integration";

function useGetMattermostIntegration(
  projectId: string,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: ["mattermost-integration", projectId],
    queryFn: () => getMattermostIntegration(projectId),
    enabled: enabled && Boolean(projectId),
  });
}

export default useGetMattermostIntegration;

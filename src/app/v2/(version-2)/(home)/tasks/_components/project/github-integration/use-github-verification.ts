import { useDebouncedCheck } from "../code-hosting/use-debounced-check";
import type { RepositoryPath } from "../code-hosting/parse-repository-path";
import { useVerifyGithubInstallation } from "../../../_hooks/mutations/github-integration/use-create-github-integration";

export function useGithubVerification(
  projectId: string,
  repository: RepositoryPath | null,
) {
  const { mutateAsync: verify } = useVerifyGithubInstallation();
  const key = repository ? `${repository.owner}/${repository.name}` : null;

  return useDebouncedCheck(key, () => {
    if (!repository) throw new Error("Missing repository");
    return verify({
      projectId,
      repositoryOwner: repository.owner,
      repositoryName: repository.name,
    });
  });
}
